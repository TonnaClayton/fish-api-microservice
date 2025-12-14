/**
 * SeaLife (Cephalopod) Data Sync - Local Script Version
 * 
 * This script can be run locally to sync cephalopods from WoRMS API
 * and enhance them with AI before storing in DynamoDB.
 * 
 * Usage:
 *   npm run sync-sealife-local [options]
 * 
 * Options:
 *   --stage=prod      AWS stage (default: prod)
 *   --no-enhance      Skip AI enhancement (store basic data only)
 *   --dry-run         Don't write to DynamoDB, just show what would be synced
 *   --all-world       Fetch all world cephalopods (~800 species) instead of curated list
 *   --limit=N         Limit to N species (useful for testing)
 *   --concurrency=N   Number of parallel enhancement requests (default: 10, max recommended: 50)
 *   --force-re-enhance Force re-enhancement even if species already have enhanced data
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';

// Load environment variables from .env file
const envPath = resolve(process.cwd(), '.env');

if (!existsSync(envPath)) {
  console.warn(`⚠️  Warning: .env file not found at ${envPath}`);
  console.warn('   Attempting to load from current directory...');
}

const result = config({ path: envPath });

if (result.error && !process.env.OPENAI_API_KEY) {
  console.warn('⚠️  Warning: .env file not found or OPENAI_API_KEY not set');
  console.warn('   Enhancement will be skipped if OPENAI_API_KEY is missing');
}

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand, BatchGetCommand } from '@aws-sdk/lib-dynamodb';
import { FishSpecies } from '../src/types/fish';
import { WoRMSClient, WoRMSSpecies } from '../src/services/sealife/worms-client';
import { enhanceSpecies, mapCanonicalToFishSpecies } from '../src/utils/enhancement';
import { parseWoRMSDistribution } from '../src/utils/worms-distribution-parser';

// Environment variables
const AWS_REGION = process.env.AWS_REGION || 'eu-central-1';
const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';
const DRY_RUN = process.argv.includes('--dry-run');
const NO_ENHANCE = process.argv.includes('--no-enhance');
const SKIP_EXISTING = process.argv.includes('--skip-existing');
const FORCE_RE_ENHANCE = process.argv.includes('--force-re-enhance');
const LIMIT = process.argv.find(arg => arg.startsWith('--limit='))?.split('=')[1] ? parseInt(process.argv.find(arg => arg.startsWith('--limit='))!.split('=')[1], 10) : undefined;

const concurrencyArg = process.argv.find(arg => arg.startsWith('--concurrency='));
const MAX_CONCURRENCY = concurrencyArg 
  ? parseInt(concurrencyArg.split('=')[1]) || 10
  : 10;

// Initialize clients
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const dynamodb = DynamoDBDocumentClient.from(dynamoClient);
const wormsClient = new WoRMSClient();

// Table name
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;

// Checkpoint file for tracking enhanced species (local file, survives crashes)
const CHECKPOINT_DIR = resolve(process.cwd(), '.checkpoints');
const CHECKPOINT_FILE = resolve(CHECKPOINT_DIR, `enhanced-cephalopods-${STAGE}.json`);

/**
 * Checkpoint data structure - stores full enhanced data, not just names
 */
interface CheckpointData {
  enhanced: Record<string, any>; // scientific_name -> full enhanced item data
  timestamp: string;
  count: number;
}

/**
 * Load checkpoint of already-enhanced species with their full enhanced data
 */
function loadCheckpoint(): { names: Set<string>; data: Map<string, any> } {
  if (!existsSync(CHECKPOINT_FILE)) {
    return { names: new Set<string>(), data: new Map<string, any>() };
  }

  try {
    const fileData = readFileSync(CHECKPOINT_FILE, 'utf-8');
    const checkpoint = JSON.parse(fileData) as CheckpointData;
    
    const names = new Set<string>(Object.keys(checkpoint.enhanced));
    const data = new Map<string, any>(
      Object.entries(checkpoint.enhanced)
    );
    
    console.log(`   📂 Loaded checkpoint: ${names.size} species with enhanced data`);
    console.log(`   📅 Checkpoint date: ${checkpoint.timestamp}`);
    return { names, data };
  } catch (error) {
    console.warn(`   ⚠️  Could not load checkpoint file: ${error instanceof Error ? error.message : String(error)}`);
    return { names: new Set<string>(), data: new Map<string, any>() };
  }
}

/**
 * Save checkpoint with full enhanced data
 */
function saveCheckpoint(enhancedData: Map<string, any>): void {
  try {
    // Ensure checkpoint directory exists
    if (!existsSync(CHECKPOINT_DIR)) {
      mkdirSync(CHECKPOINT_DIR, { recursive: true });
    }

    const checkpoint: CheckpointData = {
      enhanced: Object.fromEntries(enhancedData),
      timestamp: new Date().toISOString(),
      count: enhancedData.size
    };

    writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2), 'utf-8');
  } catch (error) {
    console.error(`   ⚠️  Could not save checkpoint: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Add enhanced species data to checkpoint
 */
function addToCheckpoint(scientificName: string, enhancedItem: any, checkpointData: Map<string, any>): void {
  checkpointData.set(scientificName, enhancedItem);
  // Save checkpoint after each addition (for crash recovery)
  saveCheckpoint(checkpointData);
}

// Fetch ALL world cephalopod species from WoRMS
// Set to false to use TARGET_SPECIES list instead
const FETCH_ALL_CEPHALOPODS = process.argv.includes('--all-world') || process.env.FETCH_ALL_CEPHALOPODS === 'true';

// Fallback: Target Mediterranean cephalopod species (if FETCH_ALL_CEPHALOPODS is false)
const TARGET_SPECIES = [
  // Octopuses (7 species)
  'Octopus vulgaris',      // Common octopus
  'Eledone moschata',      // Musky octopus
  'Octopus cyanea',        // Big blue octopus
  'Pinnoctopus macropus',  // White-spotted octopus
  'Octopus salutii',       // Salutii's octopus
  'Scaeurgus unicirrhus',  // Single-finned octopus
  
  // Squids (9 species)
  'Loligo vulgaris',       // European squid
  'Loligo forbesii',       // Veined squid
  'Alloteuthis subulata',  // European common squid
  'Alloteuthis media',     // Midsize squid
  'Illex coindetii',       // Broadtail shortfin squid
  'Todarodes sagittatus',  // European flying squid
  'Sepioteuthis sepioidea', // Caribbean reef squid
  'Rossia macrosoma',      // Stout bobtail squid
  'Sepiola rondeletii',     // Dwarf bobtail squid
  'Sepiola affinis',        // Affinis bobtail squid
  
  // Cuttlefish (5 species)
  'Sepia officinalis',     // Common cuttlefish
  'Rhombosepion elegans',  // Elegant cuttlefish
  'Rhombosepion orbignyanum', // Pink cuttlefish
  'Sepia bertheloti',      // African cuttlefish
  'Sepia hierredda',       // Giant cuttlefish
];

/**
 * Transform WoRMS species to FishSpecies format
 * Now includes distribution data from WoRMS
 */
async function transformWoRMSToFishSpecies(
  wormsSpecies: WoRMSSpecies,
  wormsClient: WoRMSClient,
  commonName?: string
): Promise<FishSpecies> {
  const scientificName = wormsSpecies.scientificname;
  const [genus, ...speciesParts] = scientificName.split(' ');
  const species = speciesParts.join(' ');

  // Determine water type from WoRMS flags
  let waterType: 'saltwater' | 'freshwater' | 'brackish' | 'mixed' = 'saltwater';
  if (wormsSpecies.isMarine && wormsSpecies.isBrackish) {
    waterType = 'brackish';
  } else if (wormsSpecies.isMarine && wormsSpecies.isFreshwater) {
    waterType = 'mixed';
  } else if (wormsSpecies.isMarine) {
    waterType = 'saltwater';
  } else if (wormsSpecies.isFreshwater) {
    waterType = 'freshwater';
  }

  // Generate a spec_code (use AphiaID as unique identifier)
  const specCode = 1000000 + wormsSpecies.AphiaID; // Offset to avoid conflicts with fish SpecCodes

  // Fetch and parse distribution data
  let countries: string[] = [];
  let fao_areas: number[] = [];
  
  try {
    const distributions = await wormsClient.getDistribution(wormsSpecies.AphiaID);
    if (distributions && distributions.length > 0) {
      const parsed = parseWoRMSDistribution(distributions);
      countries = parsed.countries;
      fao_areas = parsed.fao_areas;
    }
  } catch (error) {
    // If distribution fetch fails, continue with empty arrays
    console.warn(`   ⚠️  Could not fetch distribution for ${scientificName}: ${error instanceof Error ? error.message : String(error)}`);
  }

  return {
    scientific_name: scientificName,
    common_name: commonName || scientificName,
    family: wormsSpecies.family || 'Unknown',
    genus: genus,
    species: species,
    spec_code: specCode,
    
    // Classification
    order: wormsSpecies.order || undefined,
    class: wormsSpecies.class || 'Cephalopoda',
    
    // Habitat (defaults for cephalopods)
    water_type: waterType,
    habitat: 'demersal', // Most cephalopods are demersal
    
    // Distribution (now populated from WoRMS distribution API)
    countries,
    fao_areas,
    
    // Risk & importance
    is_dangerous: false, // Most cephalopods are not dangerous
    is_toxic: false,    // Some octopuses can be venomous, but not toxic to eat
    
    // URLs
    fishbase_url: wormsSpecies.url,
    image_url: undefined, // WoRMS doesn't provide images directly
    
    // Metadata
    last_updated: new Date().toISOString(),
    data_quality: 'verified',
  } as FishSpecies & { species_type?: 'cephalopod' };
}

/**
 * Batch write items to DynamoDB (local version)
 */
async function batchWriteItemsLocal(
  tableName: string,
  items: Record<string, any>[]
): Promise<number> {
  if (items.length === 0) return 0;
  
  // DynamoDB batch write has 25 item limit
  const batches = [];
  for (let i = 0; i < items.length; i += 25) {
    batches.push(items.slice(i, i + 25));
  }

  let savedCount = 0;
  for (const batch of batches) {
    try {
      await dynamodb.send(
        new BatchWriteCommand({
          RequestItems: {
            [tableName]: batch.map((item) => ({
              PutRequest: {
                Item: item,
              },
            })),
          },
        })
      );
      savedCount += batch.length;
    } catch (error) {
      console.error(`   ⚠️  DynamoDB BatchWrite Error (batch of ${batch.length}):`, error instanceof Error ? error.message : String(error));
      // Continue with next batch instead of throwing
    }
  }
  
  return savedCount;
}

/**
 * Check which species already exist in DynamoDB with enhanced data
 */
async function getExistingEnhancedSpecies(
  tableName: string,
  scientificNames: string[]
): Promise<Set<string>> {
  const existingEnhanced = new Set<string>();
  
  // DynamoDB BatchGet has 100 item limit, so we need to batch
  const batches = [];
  for (let i = 0; i < scientificNames.length; i += 100) {
    batches.push(scientificNames.slice(i, i + 100));
  }

  for (const batch of batches) {
    try {
      const keys = batch.map(name => ({ scientific_name: name }));
      const result = await dynamodb.send(
        new BatchGetCommand({
          RequestItems: {
            [tableName]: {
              Keys: keys,
              // Only fetch fields that indicate enhancement
              ProjectionExpression: 'scientific_name, description, enhanced_metadata, species_type'
            }
          }
        })
      );

      if (result.Responses && result.Responses[tableName]) {
        for (const item of result.Responses[tableName]) {
          // Check if species has enhanced data (description or enhanced_metadata)
          // and is a cephalopod
          if (item.species_type === 'cephalopod' && 
              (item.description || item.enhanced_metadata)) {
            existingEnhanced.add(item.scientific_name);
          }
        }
      }
    } catch (error) {
      console.error(`   ⚠️  Error checking existing species (batch):`, error instanceof Error ? error.message : String(error));
      // Continue - we'll just enhance everything if check fails
    }
  }

  return existingEnhanced;
}

/**
 * Incremental batch write - accumulates items and writes when buffer is full
 * Thread-safe for concurrent access
 */
class IncrementalWriter {
  private buffer: Record<string, any>[] = [];
  private readonly batchSize: number = 25;
  private readonly tableName: string;
  private totalSaved: number = 0;
  private dryRun: boolean;
  private flushPromise: Promise<number> = Promise.resolve(0); // Lock for flush operations

  constructor(tableName: string, dryRun: boolean = false) {
    this.tableName = tableName;
    this.dryRun = dryRun;
  }

  async add(item: Record<string, any>): Promise<void> {
    // Wait for any ongoing flush to complete
    await this.flushPromise;
    
    // Add item to buffer (this is now safe since we waited for flush)
    this.buffer.push(item);
    
    // Write when buffer reaches batch size
    if (this.buffer.length >= this.batchSize) {
      this.flushPromise = this.flush();
      await this.flushPromise;
    }
  }

  async flush(): Promise<number> {
    // Wait for any ongoing flush to complete
    await this.flushPromise;
    
    if (this.buffer.length === 0) return 0;
    
    // Create a new promise for this flush operation
    this.flushPromise = (async () => {
      if (this.dryRun) {
        this.buffer.forEach((item, i) => {
          console.log(`   [DRY RUN] Would save: ${item.scientific_name}`);
        });
        const count = this.buffer.length;
        this.buffer = [];
        return count;
      }
      
      const bufferCopy = [...this.buffer]; // Copy buffer before clearing
      this.buffer = []; // Clear buffer immediately
      
      const saved = await batchWriteItemsLocal(this.tableName, bufferCopy);
      this.totalSaved += saved;
      return saved;
    })();
    
    return this.flushPromise;
  }

  getTotalSaved(): number {
    return this.totalSaved;
  }
}

/**
 * Main sync function
 */
async function syncSeaLife() {
  const startTime = Date.now();
  console.log('\n🐙 SeaLife (Cephalopod) Data Sync - Local Script');
  console.log('='.repeat(60));
  console.log(`Stage: ${STAGE}`);
  console.log(`Table: ${TABLE_NAME}`);
  console.log(`Region: ${AWS_REGION}`);
  console.log(`Dry run: ${DRY_RUN ? 'YES' : 'NO'}`);
  console.log(`Enhancement: ${NO_ENHANCE ? 'DISABLED' : 'ENABLED'}`);
  console.log(`Fetch all world cephalopods: ${FETCH_ALL_CEPHALOPODS ? 'YES (~800 species)' : 'NO (curated list)'}`);
  if (LIMIT) {
    console.log(`Limit: ${LIMIT} species (TEST MODE)`);
  }
  if (!NO_ENHANCE) {
    console.log(`Concurrency: ${MAX_CONCURRENCY} parallel requests`);
  }
  console.log('='.repeat(60));

  const transformedSpecies: (FishSpecies & { species_type?: 'cephalopod' })[] = [];

  try {
    // Step 1: Fetch species from WoRMS API
    console.log('\n📥 Step 1: Fetching species from WoRMS API...');
    
    let allWoRMSSpecies: WoRMSSpecies[] = [];
    
    if (FETCH_ALL_CEPHALOPODS) {
      console.log('   🌍 Fetching ALL world cephalopod species (this may take a while)...');
      if (LIMIT) {
        console.log(`   🎯 TEST MODE: Will stop after finding ${LIMIT} species`);
      }
      console.log('   ⏳ This will recursively traverse the Cephalopoda taxonomy tree...');
      console.log('   📊 Progress will be shown below:\n');
      
      allWoRMSSpecies = await wormsClient.getAllCephalopodSpecies(11707, 10, 100, LIMIT);
      console.log(`   ✅ Fetched ${allWoRMSSpecies.length} cephalopod species from WoRMS`);
    } else {
      console.log(`   📋 Using curated list: ${TARGET_SPECIES.length} species`);
      const speciesMap = await wormsClient.getSpeciesBatch(TARGET_SPECIES);
      
      // Convert Map to Array
      for (const [scientificName, wormsSpecies] of speciesMap.entries()) {
        if (wormsSpecies.status === 'accepted') {
          allWoRMSSpecies.push(wormsSpecies);
        }
      }
      console.log(`   ✅ Fetched ${allWoRMSSpecies.length} species`);
    }

    // Step 2: Transform to FishSpecies format
    console.log('\n🔄 Step 2: Transforming species data...');
    console.log(`   Processing ${allWoRMSSpecies.length} species...\n`);
    
    const basicSpecies: FishSpecies[] = [];
    let skippedCount = 0;
    
    for (let i = 0; i < allWoRMSSpecies.length; i++) {
      const wormsSpecies = allWoRMSSpecies[i];
      const progress = `[${i + 1}/${allWoRMSSpecies.length}]`;
      
      if (wormsSpecies.status !== 'accepted') {
        skippedCount++;
        if (skippedCount <= 5) {
          console.log(`   ${progress} ⚠️  Skipping ${wormsSpecies.scientificname} (status: ${wormsSpecies.status})`);
        }
        continue;
      }

      const transformed = await transformWoRMSToFishSpecies(wormsSpecies, wormsClient);
      basicSpecies.push(transformed);
      
      // Show distribution info if available
      const distInfo = transformed.countries.length > 0 || transformed.fao_areas.length > 0
        ? ` (${transformed.countries.length} countries, ${transformed.fao_areas.length} FAO areas)`
        : '';
      
      // Always show progress for small batches, or every 10th for large batches
      if (allWoRMSSpecies.length <= 50) {
        console.log(`   ${progress} ✅ ${wormsSpecies.scientificname}${distInfo}`);
      } else if ((i + 1) % 10 === 0 || i === allWoRMSSpecies.length - 1) {
        console.log(`   ${progress} ✅ Transformed ${basicSpecies.length} species...`);
      } else {
        // Show inline progress for large batches
        process.stdout.write(`\r   ${progress} Processing... ${basicSpecies.length} transformed`);
      }
      
      // Small delay to avoid rate limiting on distribution API calls
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(''); // New line after progress
    if (skippedCount > 5) {
      console.log(`   ⚠️  Skipped ${skippedCount} species (non-accepted status)`);
    }

    console.log(`✅ Transformed ${basicSpecies.length} species (${skippedCount} skipped)`);

    // Step 2.5: Enhance with AI (only the new cephalopods, not all 33k items!)
    const enableEnhancement = !NO_ENHANCE && !!process.env.OPENAI_API_KEY;
    let enhancedCount = 0;
    let failedEnhancement = 0;
    let skippedExisting = 0;

    // Initialize incremental writer for saving as we go
    const incrementalWriter = new IncrementalWriter(TABLE_NAME, DRY_RUN);
    
    if (enableEnhancement) {
      console.log('\n🤖 Step 2.5: Enhancing with AI (with incremental saves)...');
      console.log(`   This will only enhance ${basicSpecies.length} cephalopods (cost-effective!)`);
      console.log(`   💾 Saving to DynamoDB incrementally (every 25 items) to prevent data loss...`);
      
      // Load checkpoint from local file (tracks what was enhanced even if not saved to DB)
      console.log(`\n   📂 Loading checkpoint file...`);
      const checkpoint = loadCheckpoint();
      const checkpointEnhanced = checkpoint.names; // Set of species names
      const checkpointData = checkpoint.data; // Map of scientific_name -> enhanced data
      
      // Check which species already have enhanced data in DynamoDB (unless forcing re-enhancement)
      let existingEnhanced = new Set<string>();
      let allAlreadyEnhanced = new Set<string>();
      
      if (FORCE_RE_ENHANCE) {
        console.log(`   ⚠️  FORCE RE-ENHANCEMENT MODE: Will re-enhance all species (ignoring existing data)`);
        allAlreadyEnhanced = new Set(); // Empty set = enhance everything
      } else {
        console.log(`   🔍 Checking DynamoDB for already-enhanced species...`);
        const scientificNames = basicSpecies.map(s => s.scientific_name);
        existingEnhanced = await getExistingEnhancedSpecies(TABLE_NAME, scientificNames);
        
        // Combine checkpoint + DynamoDB (union of both)
        allAlreadyEnhanced = new Set([...checkpointEnhanced, ...existingEnhanced]);
      }
      
      console.log(`   ✅ Found ${existingEnhanced.size} species already enhanced in DB`);
      console.log(`   ✅ Found ${checkpointEnhanced.size} species in checkpoint file (with saved enhanced data)`);
      console.log(`   🎯 Total to skip: ${allAlreadyEnhanced.size} species`);
      const willEnhance = basicSpecies.length - allAlreadyEnhanced.size;
      const willRestore = checkpointData.size;
      console.log(`   🎯 Will restore from checkpoint: ${willRestore} species (no OpenAI calls)`);
      console.log(`   🎯 Will enhance via OpenAI: ${willEnhance} new/missing species\n`);
      console.log(`   📊 Progress indicators:`);
      console.log(`      🤖 [OPENAI] = Calling OpenAI API (costs money)`);
      console.log(`      💾 [CHECKPOINT] = Restoring from checkpoint (free, no API call)`);
      console.log(`      ⏭️  [SKIP] = Already in DynamoDB (skipped)\n`);
      console.log(`   ⚡ Parallel processing enabled: ${MAX_CONCURRENCY} concurrent requests\n`);

      // Separate species into batches: already enhanced (checkpoint/DB) vs new
      const speciesToProcess: Array<{
        basicFish: FishSpecies;
        fishWithType: FishSpecies & { species_type: 'cephalopod' };
        needsEnhancement: boolean;
        hasCheckpointData: boolean;
      }> = [];

      for (const basicFish of basicSpecies) {
        const fishWithType = {
          ...basicFish,
          species_type: 'cephalopod' as const,
        };

        const isAlreadyEnhanced = allAlreadyEnhanced.has(basicFish.scientific_name);
        const hasCheckpoint = checkpointData.has(basicFish.scientific_name);

        speciesToProcess.push({
          basicFish,
          fishWithType,
          needsEnhancement: !isAlreadyEnhanced,
          hasCheckpointData: hasCheckpoint,
        });
      }

      // Process checkpoint restores first (sequential, fast, no API calls)
      for (const item of speciesToProcess) {
        if (!item.needsEnhancement && item.hasCheckpointData) {
          const savedEnhancedData = checkpointData.get(item.basicFish.scientific_name)!;
          transformedSpecies.push(savedEnhancedData);
          await incrementalWriter.add(savedEnhancedData);
          skippedExisting++;
          const saved = incrementalWriter.getTotalSaved();
          console.log(`   💾 [CHECKPOINT] Restored: ${item.basicFish.scientific_name} (no OpenAI call, ${saved} saved to DB)`);
        } else if (!item.needsEnhancement && !item.hasCheckpointData) {
          skippedExisting++;
          console.log(`   ⏭️  [SKIP] Already in DynamoDB: ${item.basicFish.scientific_name}`);
        }
      }

      // Process new enhancements in parallel
      const speciesToEnhance = speciesToProcess.filter(item => item.needsEnhancement);
      
      if (speciesToEnhance.length > 0) {
        console.log(`\n   🚀 Starting parallel enhancement of ${speciesToEnhance.length} species...\n`);
        
        const startTime = Date.now();
        let currentIndex = 0;
        let completed = 0;
        const total = speciesToEnhance.length;

        async function processWithConcurrency() {
          const workers = Array.from({ length: MAX_CONCURRENCY }, async () => {
            while (currentIndex < speciesToEnhance.length) {
              const index = currentIndex++;
              const item = speciesToEnhance[index];
              
              try {
                console.log(`   🤖 [OPENAI] Enhancing: ${item.basicFish.scientific_name}...`);
                const canonical = await enhanceSpecies(item.fishWithType);
                
                if (canonical) {
                  // Merge enhanced data into basic fish record
                  const enhancedData = mapCanonicalToFishSpecies(canonical, item.fishWithType);
                  const finalItem = {
                    ...item.fishWithType,
                    ...enhancedData,
                  };
                  
                  // Thread-safe: push to array (order doesn't matter)
                  transformedSpecies.push(finalItem);
                  
                  // Thread-safe: incremental writer handles batching
                  await incrementalWriter.add(finalItem);
                  
                  // Thread-safe: checkpoint update (Map operations are atomic)
                  addToCheckpoint(item.basicFish.scientific_name, finalItem, checkpointData);
                  
                  enhancedCount++;
                  completed++;
                  const saved = incrementalWriter.getTotalSaved();
                  
                  // Show progress every 5 items or at completion
                  if (completed % 5 === 0 || completed === total) {
                    const progressPercent = Math.round((completed / total) * 100);
                    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
                    const rate = (completed / ((Date.now() - startTime) / 1000)).toFixed(1);
                    const remaining = total - completed;
                    const eta = remaining > 0 ? ((remaining / parseFloat(rate)) / 60).toFixed(1) : '0';
                    console.log(`   📊 Progress: ${completed}/${total} (${progressPercent}%) | Rate: ${rate}/s | ETA: ${eta}m`);
                  }
                  
                  console.log(`   ✅ [OPENAI] Enhanced: ${item.basicFish.scientific_name} (${saved} saved to DB, ${checkpointData.size} in checkpoint)`);
                } else {
                  // If enhancement fails, store basic data
                  transformedSpecies.push(item.fishWithType);
                  await incrementalWriter.add(item.fishWithType);
                  failedEnhancement++;
                  completed++;
                  console.log(`   ⚠️  Enhancement failed, storing basic data: ${item.basicFish.scientific_name}`);
                }
              } catch (error) {
                // If enhancement errors, store basic data
                transformedSpecies.push(item.fishWithType);
                
                try {
                  await incrementalWriter.add(item.fishWithType);
                } catch (writeError) {
                  console.error(`   ⚠️  Failed to save ${item.basicFish.scientific_name} to DB:`, writeError instanceof Error ? writeError.message : String(writeError));
                }
                
                failedEnhancement++;
                completed++;
                const errorMsg = error instanceof Error ? error.message : String(error);
                console.error(`   ❌ Enhancement error for ${item.basicFish.scientific_name}: ${errorMsg}`);
                
                // If it's a quota error, warn user but continue
                if (errorMsg.includes('quota') || errorMsg.includes('rate limit') || errorMsg.includes('429')) {
                  console.log(`   ⚠️  OpenAI quota/rate limit hit! Already saved ${incrementalWriter.getTotalSaved()} species to DB.`);
                  console.log(`   💡 You can resume later - already saved items are safe in DynamoDB.`);
                }
              }
            }
          });

          await Promise.all(workers);
        }

        await processWithConcurrency();
      }

      // Flush any remaining items in buffer
      const remainingSaved = await incrementalWriter.flush();
      const totalSaved = incrementalWriter.getTotalSaved();
      
      console.log(`\n✅ Enhanced ${enhancedCount} species, ${failedEnhancement} failed (stored basic data)`);
      console.log(`⏭️  Skipped ${skippedExisting} species (already enhanced in DB)`);
      console.log(`💾 Saved ${totalSaved} species to DynamoDB (incremental saves)`);
    } else {
      // No enhancement - just use basic data
      console.log('\n⏭️  Step 2.5: Skipping enhancement');
      if (!process.env.OPENAI_API_KEY) {
        console.log('   Reason: OPENAI_API_KEY not set');
      } else {
        console.log('   Reason: --no-enhance flag set');
      }
      
      for (const basicFish of basicSpecies) {
        const fishWithType = {
          ...basicFish,
          species_type: 'cephalopod' as const,
        };
        transformedSpecies.push(fishWithType);
        await incrementalWriter.add(fishWithType);
      }
      
      // Flush any remaining items
      await incrementalWriter.flush();
      const totalSaved = incrementalWriter.getTotalSaved();
      console.log(`💾 Saved ${totalSaved} species to DynamoDB`);
    }

    // Step 3: Build index tables (country and FAO)
    if (!DRY_RUN && transformedSpecies.length > 0) {
      console.log('\n📤 Step 3: Building index tables...');
      
      // Build country index
      const countryIndexItems: any[] = [];
      for (const species of transformedSpecies) {
        if (species.countries && species.countries.length > 0) {
          for (const country of species.countries) {
            countryIndexItems.push({
              country_code: country,
              scientific_name: species.scientific_name,
              common_name: species.common_name,
              spec_code: species.spec_code,
              water_type: species.water_type,
              image_url: species.image_url,
              family: species.family,
              species_type: species.species_type || 'cephalopod',
              class: species.class || 'Cephalopoda',
            });
          }
        }
      }
      
      if (countryIndexItems.length > 0) {
        console.log(`   Building country index: ${countryIndexItems.length} entries...`);
        let loaded = 0;
        const batchSize = 25;
        for (let i = 0; i < countryIndexItems.length; i += batchSize) {
          const batch = countryIndexItems.slice(i, i + batchSize);
          await dynamodb.send(
            new BatchWriteCommand({
              RequestItems: {
                [`fish-api-microservice-by-country-${STAGE}`]: batch.map(item => ({
                  PutRequest: { Item: item },
                })),
              },
            })
          );
          loaded += batch.length;
          if (loaded % 500 === 0 || loaded === countryIndexItems.length) {
            console.log(`   Progress: ${loaded}/${countryIndexItems.length} country entries`);
          }
        }
        console.log(`   ✅ Built country index`);
      } else {
        console.log(`   ⚠️  No country data to index`);
      }
      
      // Build FAO index
      const faoIndexItems: any[] = [];
      for (const species of transformedSpecies) {
        if (species.fao_areas && species.fao_areas.length > 0) {
          for (const faoArea of species.fao_areas) {
            faoIndexItems.push({
              fao_area: faoArea,
              scientific_name: species.scientific_name,
              common_name: species.common_name,
              spec_code: species.spec_code,
              water_type: species.water_type,
              image_url: species.image_url,
              family: species.family,
              species_type: species.species_type || 'cephalopod',
              class: species.class || 'Cephalopoda',
            });
          }
        }
      }
      
      if (faoIndexItems.length > 0) {
        console.log(`   Building FAO index: ${faoIndexItems.length} entries...`);
        let loaded = 0;
        const batchSize = 25;
        for (let i = 0; i < faoIndexItems.length; i += batchSize) {
          const batch = faoIndexItems.slice(i, i + batchSize);
          await dynamodb.send(
            new BatchWriteCommand({
              RequestItems: {
                [`fish-api-microservice-by-fao-${STAGE}`]: batch.map(item => ({
                  PutRequest: { Item: item },
                })),
              },
            })
          );
          loaded += batch.length;
          if (loaded % 500 === 0 || loaded === faoIndexItems.length) {
            console.log(`   Progress: ${loaded}/${faoIndexItems.length} FAO entries`);
          }
        }
        console.log(`   ✅ Built FAO index`);
      } else {
        console.log(`   ⚠️  No FAO data to index`);
      }
    }

    // Step 4: Final check and summary
    console.log('\n📤 Step 4: Final DynamoDB summary...');
    
    if (transformedSpecies.length === 0) {
      console.log('   ⚠️  No species to load');
      return;
    }

    const totalSaved = incrementalWriter.getTotalSaved();
    if (DRY_RUN) {
      console.log(`   [DRY RUN] Would have loaded ${transformedSpecies.length} cephalopod species`);
      console.log(`   [DRY RUN] Sample species:`);
      transformedSpecies.slice(0, 5).forEach((fish, index) => {
        console.log(`      ${index + 1}. ${fish.scientific_name} (${fish.common_name})`);
      });
      console.log('\n   Run without --dry-run to actually sync to DynamoDB');
    } else {
      console.log(`   ✅ Total saved to DynamoDB: ${totalSaved} species`);
      if (totalSaved < transformedSpecies.length) {
        console.log(`   ⚠️  Warning: ${transformedSpecies.length - totalSaved} species were processed but not saved`);
        console.log(`   💡 This might indicate some write failures. Check logs above.`);
      }
    }

    const duration = Math.round((Date.now() - startTime) / 1000);
    
    console.log(`\n🎉 Sync complete!`);
    console.log(`   Duration: ${duration}s (${Math.floor(duration / 60)}m ${duration % 60}s)`);
    console.log(`   Species processed: ${transformedSpecies.length}`);
    console.log(`   Species saved to DB: ${totalSaved}`);
    if (enableEnhancement) {
      console.log(`   Enhanced: ${enhancedCount}`);
      console.log(`   Skipped (already enhanced): ${skippedExisting}`);
      console.log(`   Basic only: ${failedEnhancement}`);
    }
    
    if (totalSaved < transformedSpecies.length && !DRY_RUN) {
      console.log(`\n⚠️  Warning: Not all species were saved to DynamoDB`);
      console.log(`   Missing: ${transformedSpecies.length - totalSaved} species`);
      console.log(`   Check error logs above for details.`);
    }

  } catch (error) {
    console.error('\n❌ Sync failed:', error);
    if (error instanceof Error) {
      console.error(`   Message: ${error.message}`);
      console.error(`   Stack: ${error.stack}`);
    }
    process.exit(1);
  }
}

// Run if executed directly
syncSeaLife().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

export { syncSeaLife };

