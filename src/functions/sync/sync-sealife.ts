/**
 * SeaLife (Cephalopod) Data Sync from WoRMS API with AI Enhancement
 * 
 * This function:
 * 1. Fetches cephalopod species from WoRMS API
 * 2. Transforms to match FishSpecies schema
 * 3. Enhances each species with AI (descriptions, fishing methods, etc.)
 * 4. Stores enhanced data in same DynamoDB table with species_type='cephalopod'
 * 
 * ⚠️ Requires OPENAI_API_KEY environment variable for enhancement.
 * If enhancement fails, basic data will still be stored.
 * 
 * Usage:
 *   serverless invoke --function syncSeaLife --stage dev
 */

import { Handler } from 'aws-lambda';
import { batchWriteItems, TABLES } from '../../utils/dynamodb';
import { FishSpecies } from '../../types/fish';
import { WoRMSClient, WoRMSSpecies } from '../../services/sealife/worms-client';
import { enhanceSpecies, mapCanonicalToFishSpecies } from '../../utils/enhancement';
import { parseWoRMSDistribution } from '../../utils/worms-distribution-parser';
import { BatchWriteCommand } from '@aws-sdk/lib-dynamodb';
import { dynamodb } from '../../utils/dynamodb';

// Fetch ALL world cephalopod species from WoRMS
// Set to false to use TARGET_SPECIES list instead
const FETCH_ALL_CEPHALOPODS = process.env.FETCH_ALL_CEPHALOPODS !== 'false'; // Default: true
const LIMIT = process.env.LIMIT ? parseInt(process.env.LIMIT, 10) : undefined; // Optional limit for testing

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
  // For cephalopods, we'll use negative numbers or offset to avoid conflicts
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
    console.warn(`Could not fetch distribution for ${scientificName}: ${error instanceof Error ? error.message : String(error)}`);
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
    
    // Physical characteristics (not available from WoRMS basic data)
    // Can be enhanced later with additional API calls
    
    // Risk & importance
    is_dangerous: false, // Most cephalopods are not dangerous
    is_toxic: false,    // Some octopuses can be venomous, but not toxic to eat
    
    // URLs
    fishbase_url: wormsSpecies.url,
    image_url: undefined, // WoRMS doesn't provide images directly
    
    // Metadata
    last_updated: new Date().toISOString(),
    data_quality: 'verified',
    
    // Add species type to distinguish from fish
    // Note: We'll need to update the FishSpecies type to include this
    // For now, we can use a custom field or check class === 'Cephalopoda'
  } as FishSpecies & { species_type?: 'cephalopod' };
}

/**
 * Main sync handler
 */
export const handler: Handler = async (event, context) => {
  const startTime = Date.now();
  console.log('🐙 Starting SeaLife (Cephalopod) data sync from WoRMS API...');

  const wormsClient = new WoRMSClient();
  const transformedSpecies: (FishSpecies & { species_type?: 'cephalopod' })[] = [];

  try {
    // Step 1: Fetch species from WoRMS API
    console.log('\n📥 Step 1: Fetching species from WoRMS API...');
    
    let allWoRMSSpecies: WoRMSSpecies[] = [];
    
    if (FETCH_ALL_CEPHALOPODS) {
      console.log('   🌍 Fetching ALL world cephalopod species (this may take a while)...');
      console.log('   ⏳ This will recursively traverse the Cephalopoda taxonomy tree...');
      
      allWoRMSSpecies = await wormsClient.getAllCephalopodSpecies();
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
    console.log(`   Processing ${allWoRMSSpecies.length} species...`);
    
    const basicSpecies: FishSpecies[] = [];
    let skippedCount = 0;
    
    for (const wormsSpecies of allWoRMSSpecies) {
      if (wormsSpecies.status !== 'accepted') {
        skippedCount++;
        if (skippedCount <= 5) {
          console.log(`   ⚠️  Skipping ${wormsSpecies.scientificname} (status: ${wormsSpecies.status})`);
        }
        continue;
      }

      const transformed = await transformWoRMSToFishSpecies(wormsSpecies, wormsClient);
      basicSpecies.push(transformed);
      
      // Log progress for large batches
      if (allWoRMSSpecies.length > 50 && basicSpecies.length % 50 === 0) {
        console.log(`   ✅ Transformed ${basicSpecies.length}/${allWoRMSSpecies.length} species...`);
      } else if (allWoRMSSpecies.length <= 50) {
        console.log(`   ✅ Transformed: ${wormsSpecies.scientificname}`);
      }
      
      // Small delay to avoid rate limiting on distribution API calls
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    if (skippedCount > 5) {
      console.log(`   ⚠️  ... and ${skippedCount - 5} more skipped (non-accepted status)`);
    }

    console.log(`✅ Transformed ${basicSpecies.length} species (${skippedCount} skipped)`);

    // Step 2.5: Enhance with AI (only the new cephalopods, not all 33k items!)
    console.log('\n🤖 Step 2.5: Enhancing with AI...');
    console.log(`   This will only enhance ${basicSpecies.length} cephalopods (cost-effective!)`);
    
    const enableEnhancement = process.env.ENABLE_ENHANCEMENT !== 'false'; // Default: true
    let enhancedCount = 0;
    let failedEnhancement = 0;

    for (const basicFish of basicSpecies) {
      const fishWithType = {
        ...basicFish,
        species_type: 'cephalopod' as const,
      };

      if (enableEnhancement) {
        try {
          const canonical = await enhanceSpecies(fishWithType);
          
          if (canonical) {
            // Merge enhanced data into basic fish record
            const enhancedData = mapCanonicalToFishSpecies(canonical, fishWithType);
            transformedSpecies.push({
              ...fishWithType,
              ...enhancedData,
            });
            enhancedCount++;
            console.log(`   ✅ Enhanced: ${basicFish.scientific_name}`);
          } else {
            // If enhancement fails, store basic data
            transformedSpecies.push(fishWithType);
            failedEnhancement++;
            console.log(`   ⚠️  Enhancement failed, storing basic data: ${basicFish.scientific_name}`);
          }
        } catch (error) {
          // If enhancement errors, store basic data
          transformedSpecies.push(fishWithType);
          failedEnhancement++;
          console.error(`   ❌ Enhancement error for ${basicFish.scientific_name}:`, error instanceof Error ? error.message : String(error));
        }
      } else {
        // Enhancement disabled, store basic data
        transformedSpecies.push(fishWithType);
        console.log(`   ⏭️  Enhancement disabled, storing basic data: ${basicFish.scientific_name}`);
      }
    }

    if (enableEnhancement) {
      console.log(`✅ Enhanced ${enhancedCount} species, ${failedEnhancement} failed (stored basic data)`);
    }

    // Step 3: Load into DynamoDB
    console.log('\n📤 Step 3: Loading into DynamoDB...');
    
    if (transformedSpecies.length === 0) {
      console.log('   ⚠️  No species to load');
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          message: 'No species to sync',
          stats: { species: 0 },
        }),
      };
    }

    // Check if we should skip existing items (default: false - will overwrite/update)
    const skipExisting = process.env.SKIP_EXISTING === 'true';
    
    if (skipExisting) {
      console.log('   ℹ️  Skip existing mode: Will check for existing species and skip them');
    } else {
      console.log('   ℹ️  Update mode: Will overwrite existing species with same scientific_name');
    }
    
    const result = await batchWriteItems(TABLES.SPECIES, transformedSpecies, skipExisting);
    
    if (skipExisting) {
      console.log(`   ✅ Loaded ${result.written} new cephalopod species, skipped ${result.skipped} existing`);
    } else {
      console.log(`   ✅ Loaded/Updated ${result.written} cephalopod species`);
    }

    // Step 4: Build index tables (country and FAO)
    console.log('\n📤 Step 4: Building index tables...');
    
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
              [TABLES.COUNTRY]: batch.map(item => ({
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
              [TABLES.FAO]: batch.map(item => ({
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
    
    const duration = Math.round((Date.now() - startTime) / 1000);
    
    console.log(`\n🎉 Sync complete!`);
    console.log(`   Duration: ${duration}s`);
    console.log(`   Species loaded: ${result.written}${skipExisting ? ` (${result.skipped} skipped)` : ''}`);

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
            message: `Synced ${result.written} cephalopod species in ${duration}s${skipExisting ? ` (${result.skipped} skipped)` : ''}`,
            stats: {
              species: result.written,
              skipped: result.skipped,
              enhanced: enableEnhancement ? enhancedCount : 0,
              basic_only: failedEnhancement,
              duration_seconds: duration,
            },
      }),
    };
  } catch (error) {
    console.error('❌ Sync failed:', error);
    
    const duration = Math.round((Date.now() - startTime) / 1000);
    
    return {
      statusCode: 500,
      body: JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration_seconds: duration,
      }),
    };
  }
};

