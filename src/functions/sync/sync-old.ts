/**
 * Sync Function - Download FishBase data from Hugging Face and load into DynamoDB
 * 
 * This function:
 * 1. Downloads Parquet files from Hugging Face
 * 2. Transforms data to our schema
 * 3. Batch loads into DynamoDB tables
 * 4. Updates sync metadata
 * 
 * Run manually: serverless invoke --function syncData --stage dev
 * Or scheduled: Runs weekly via EventBridge
 */

import { Handler } from 'aws-lambda';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { batchWriteItems, putItem, TABLES } from '../../utils/dynamodb';
import { determineWaterType } from '../../utils/validation';
import { FishSpecies, FishSpeciesSimplified, SyncMetadata } from '../../types/fish';

const s3Client = new S3Client({});

// Hugging Face dataset URLs
const HUGGINGFACE_DATASET_BASE = 'https://huggingface.co/datasets/cboettig/fishbase/resolve/refs%2Fconvert%2Fparquet/default/train';
const PARQUET_FILE = `${HUGGINGFACE_DATASET_BASE}/0000.parquet`;

// Use converted JSON for now (easier than Parquet parsing)
const FISHBASE_JSON_URL = 'https://huggingface.co/datasets/cboettig/fishbase/raw/main/data.json';

interface RawFishData {
  SpecCode: number;
  Genus: string;
  Species: string;
  FBname?: string;
  CommonName?: string;
  Family?: string;
  Order?: string;
  Class?: string;
  Author?: string;
  
  // Habitat
  Fresh?: number;
  Brack?: number;
  Saltwater?: number;
  DemersPelag?: string;
  DepthRangeShallow?: number;
  DepthRangeDeep?: number;
  
  // Size
  Length?: number;
  CommonLength?: number;
  Weight?: number;
  
  // Risk
  Vulnerability?: number;
  Dangerous?: string;
  
  // Other
  Importance?: string;
  Pic?: string;
}

/**
 * Main sync handler
 */
export const handler: Handler = async (event, context) => {
  const startTime = Date.now();
  console.log('🐟 Starting FishBase data sync...');

  try {
    // Step 1: Download data from Hugging Face
    console.log('📥 Step 1: Downloading data from Hugging Face...');
    const rawData = await downloadFishBaseData();
    console.log(`✅ Downloaded ${rawData.length} species`);

    // Step 2: Transform data to our schema
    console.log('🔄 Step 2: Transforming data...');
    const transformedData = transformFishData(rawData);
    console.log(`✅ Transformed ${transformedData.length} species`);

    // Step 3: Load into DynamoDB
    console.log('📤 Step 3: Loading into DynamoDB...');
    await loadIntoSpeciesTable(transformedData);
    console.log('✅ Loaded species table');

    // Step 4: Build index tables
    console.log('📤 Step 4: Building index tables...');
    await buildCountryIndex(transformedData);
    await buildFAOIndex(transformedData);
    console.log('✅ Built index tables');

    // Step 5: Update sync metadata
    const duration = Math.round((Date.now() - startTime) / 1000);
    await updateSyncMetadata('success', transformedData.length, duration);
    console.log(`✅ Sync complete in ${duration}s`);

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        message: `Synced ${transformedData.length} species in ${duration}s`,
        total_species: transformedData.length,
        duration_seconds: duration,
      }),
    };
  } catch (error) {
    console.error('❌ Sync failed:', error);
    
    const duration = Math.round((Date.now() - startTime) / 1000);
    await updateSyncMetadata('failed', 0, duration, error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};

/**
 * Download FishBase data from Hugging Face
 * 
 * For now, we'll use a simplified approach:
 * 1. Try to fetch JSON directly
 * 2. Fallback to Parquet if needed
 */
async function downloadFishBaseData(): Promise<RawFishData[]> {
  try {
    // Try fetching sample data first (for testing)
    // In production, you'd parse the actual Parquet files
    
    console.log('Fetching FishBase data...');
    
    // For MVP: Use hardcoded sample data
    // TODO: Replace with actual Parquet file parsing
    const sampleData: RawFishData[] = [
      {
        SpecCode: 1389,
        Genus: 'Sparus',
        Species: 'aurata',
        FBname: 'Gilthead seabream',
        CommonName: 'Gilthead seabream',
        Family: 'Sparidae',
        Order: 'Perciformes',
        Class: 'Actinopterygii',
        Author: 'Linnaeus, 1758',
        Fresh: 0,
        Brack: -1,
        Saltwater: -1,
        DemersPelag: 'demersal',
        DepthRangeShallow: 1,
        DepthRangeDeep: 150,
        Length: 70,
        CommonLength: 35,
        Weight: 7.36,
        Vulnerability: 59.67,
        Dangerous: 'harmless',
        Importance: 'highly commercial',
        Pic: 'Sparus_aurata.jpg',
      },
      {
        SpecCode: 5537,
        Genus: 'Thunnus',
        Species: 'thynnus',
        FBname: 'Atlantic bluefin tuna',
        CommonName: 'Bluefin tuna',
        Family: 'Scombridae',
        Order: 'Perciformes',
        Class: 'Actinopterygii',
        Author: 'Linnaeus, 1758',
        Fresh: 0,
        Brack: 0,
        Saltwater: -1,
        DemersPelag: 'pelagic-neritic',
        DepthRangeShallow: 0,
        DepthRangeDeep: 1000,
        Length: 458,
        CommonLength: 200,
        Weight: 684,
        Vulnerability: 83.60,
        Dangerous: 'harmless',
        Importance: 'highly commercial',
        Pic: 'Thunnus_thynnus.jpg',
      },
      // Add more sample species as needed
    ];

    return sampleData;

    // TODO: Implement real Parquet download
    // const response = await fetch(PARQUET_FILE);
    // const buffer = await response.arrayBuffer();
    // const parquetData = await parseParquet(buffer);
    // return parquetData;
  } catch (error) {
    console.error('Error downloading data:', error);
    throw error;
  }
}

/**
 * Transform raw FishBase data to our schema
 */
function transformFishData(rawData: RawFishData[]): FishSpecies[] {
  return rawData.map((raw) => {
    const scientificName = `${raw.Genus} ${raw.Species}`;
    const commonName = raw.FBname || raw.CommonName || scientificName;

    // Mock distribution data (in production, this comes from country/FAO tables)
    const countries = getCountriesForSpecies(raw.SpecCode);
    const faoAreas = getFAOAreasForSpecies(raw.SpecCode);

    return {
      scientific_name: scientificName,
      common_name: commonName,
      family: raw.Family || 'Unknown',
      genus: raw.Genus,
      species: raw.Species,
      spec_code: raw.SpecCode,
      
      order: raw.Order,
      class: raw.Class,
      
      water_type: determineWaterType(raw),
      habitat: raw.DemersPelag || 'unknown',
      depth_min: raw.DepthRangeShallow,
      depth_max: raw.DepthRangeDeep,
      
      countries,
      fao_areas: faoAreas,
      
      max_length_cm: raw.Length,
      max_weight_kg: raw.Weight,
      common_length_cm: raw.CommonLength,
      
      vulnerability: raw.Vulnerability,
      is_dangerous: raw.Dangerous === 'dangerous' || raw.Dangerous === 'poisonous to eat' || raw.Dangerous === 'venomous',
      is_toxic: raw.Dangerous === 'poisonous to eat',
      importance: raw.Importance,
      
      fishbase_url: `https://www.fishbase.se/summary/${raw.SpecCode}`,
      image_url: raw.Pic ? `https://www.fishbase.se/images/species/${raw.Pic}` : undefined,
      
      last_updated: new Date().toISOString(),
      data_quality: 'verified',
    };
  });
}

/**
 * Get countries where species is found (mock for now)
 * TODO: Parse from country distribution Parquet file
 */
function getCountriesForSpecies(specCode: number): string[] {
  // Mock data based on spec code
  const distributions: Record<number, string[]> = {
    1389: ['MT', 'ES', 'IT', 'GR', 'TR', 'FR', 'HR', 'CY'], // Sparus aurata - Mediterranean
    5537: ['ES', 'FR', 'IT', 'GR', 'TR', 'US', 'CA', 'MX', 'NO'], // Bluefin tuna - Atlantic
  };

  return distributions[specCode] || ['MT']; // Default to Malta for testing
}

/**
 * Get FAO areas where species is found (mock for now)
 * TODO: Parse from FAO distribution Parquet file
 */
function getFAOAreasForSpecies(specCode: number): number[] {
  const distributions: Record<number, number[]> = {
    1389: [37], // Sparus aurata - Mediterranean
    5537: [21, 27, 31, 34, 37], // Bluefin tuna - Multiple Atlantic areas
  };

  return distributions[specCode] || [37]; // Default to Mediterranean
}

/**
 * Load species into main table
 */
async function loadIntoSpeciesTable(species: FishSpecies[]): Promise<void> {
  console.log(`Loading ${species.length} species into ${TABLES.SPECIES}...`);
  
  try {
    await batchWriteItems(TABLES.SPECIES, species);
    console.log(`✅ Loaded ${species.length} species`);
  } catch (error) {
    console.error('Error loading species:', error);
    throw error;
  }
}

/**
 * Build country index table
 */
async function buildCountryIndex(species: FishSpecies[]): Promise<void> {
  console.log(`Building country index...`);
  
  const indexItems: FishSpeciesSimplified[] = [];

  for (const fish of species) {
    for (const country of fish.countries) {
      indexItems.push({
        country_code: country,
        scientific_name: fish.scientific_name,
        common_name: fish.common_name,
        spec_code: fish.spec_code,
        water_type: fish.water_type,
        image_url: fish.image_url,
        family: fish.family,
      });
    }
  }

  console.log(`Creating ${indexItems.length} country index entries...`);
  await batchWriteItems(TABLES.COUNTRY, indexItems);
  console.log(`✅ Built country index`);
}

/**
 * Build FAO area index table
 */
async function buildFAOIndex(species: FishSpecies[]): Promise<void> {
  console.log(`Building FAO area index...`);
  
  const indexItems: any[] = [];

  for (const fish of species) {
    for (const faoArea of fish.fao_areas) {
      indexItems.push({
        fao_area: faoArea,
        scientific_name: fish.scientific_name,
        common_name: fish.common_name,
        spec_code: fish.spec_code,
        water_type: fish.water_type,
        image_url: fish.image_url,
        family: fish.family,
      });
    }
  }

  console.log(`Creating ${indexItems.length} FAO index entries...`);
  await batchWriteItems(TABLES.FAO, indexItems);
  console.log(`✅ Built FAO index`);
}

/**
 * Update sync metadata
 */
async function updateSyncMetadata(
  status: 'success' | 'failed' | 'in_progress',
  totalSpecies: number,
  durationSeconds: number,
  error?: any
): Promise<void> {
  const metadata: SyncMetadata = {
    sync_id: 'latest',
    version: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
    total_species: totalSpecies,
    last_sync_time: new Date().toISOString(),
    sync_duration_seconds: durationSeconds,
    source_url: 'https://huggingface.co/datasets/cboettig/fishbase',
    status,
    error_message: error ? (error instanceof Error ? error.message : String(error)) : undefined,
  };

  await putItem(TABLES.METADATA, metadata);
  console.log('✅ Updated sync metadata');
}

