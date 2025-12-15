/**
 * FishBase Data Sync - Read from S3 and Load into DynamoDB
 * 
 * Prerequisites:
 * 1. Run: python3 scripts/download-fishbase.py (on your Mac)
 * 2. Run: bash scripts/upload-to-s3.sh (upload to S3)
 * 3. Run: serverless invoke --function syncData --stage dev (this function)
 * 
 * This function:
 * 1. Reads JSON files from S3
 * 2. Joins data by SpecCode
 * 3. Transforms to our schema
 * 4. Batch loads into DynamoDB
 * 
 * Cost: ~$0.01 per run
 * Duration: 3-5 minutes for 35K species
 */

import { Handler } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { batchWriteItems, putItem, TABLES } from '../../utils/dynamodb';
import { determineWaterType } from '../../utils/validation';
import { FishSpecies, SyncMetadata } from '../../types/fish';

const s3Client = new S3Client({ region: process.env.AWS_REGION });
const S3_BUCKET = process.env.S3_DATA_BUCKET || 'fish-api-data-dev';
const S3_PREFIX = 'data/';

interface SpeciesRow {
  SpecCode: number;
  Genus: string;
  Species: string;
  FBname?: string;
  Family?: string;
  Order?: string;
  Class?: string;
  Author?: string;
  Fresh?: number;
  Brack?: number;
  Saltwater?: number;
  DemersPelag?: string;
  DepthRangeShallow?: number;
  DepthRangeDeep?: number;
  Length?: number;
  CommonLength?: number;
  Weight?: number;
  Vulnerability?: number;
  Dangerous?: string;
  Importance?: string;
  Pic?: string;
}

interface CountryRow {
  C_Code: string;
  PAESE: string;
  SpecCode: number;
  Status?: string;
}

interface FAOAreaRow {
  AreaCode: number;
  SpecCode: number;
  Status?: string;
}

interface CommonNameRow {
  SpecCode: number;
  ComName: string;
  Language: string;
}

interface EcologyRow {
  SpecCode: number;
  FeedingType?: string;
  DietTroph?: number;
}

/**
 * Main sync handler
 */
export const handler: Handler = async (event, context) => {
  const startTime = Date.now();
  console.log('🐟 Starting FishBase data sync from S3...');
  console.log(`   Bucket: ${S3_BUCKET}`);
  console.log(`   Region: ${process.env.AWS_REGION}`);

  try {
    // Step 1: Download all JSON files from S3
    console.log('\n📥 Step 1: Reading JSON files from S3...');
    const [speciesData, countryData, faoData, commonNamesData, ecologyData] = 
      await Promise.all([
        readJSONFromS3<SpeciesRow[]>('species.json'),
        readJSONFromS3<CountryRow[]>('country.json'),
        readJSONFromS3<FAOAreaRow[]>('faoareas.json'),
        readJSONFromS3<CommonNameRow[]>('comnames.json'),
        readJSONFromS3<EcologyRow[]>('ecology.json'),
      ]);

    console.log(`✅ Downloaded:`);
    console.log(`   - ${speciesData.length.toLocaleString()} species`);
    console.log(`   - ${countryData.length.toLocaleString()} country records`);
    console.log(`   - ${faoData.length.toLocaleString()} FAO records`);
    console.log(`   - ${commonNamesData.length.toLocaleString()} common names`);
    console.log(`   - ${ecologyData.length.toLocaleString()} ecology records`);

    // Step 2: Build lookup maps
    console.log('\n🔄 Step 2: Building lookup maps...');
    const countryMap = buildCountryMap(countryData);
    const faoMap = buildFAOMap(faoData);
    const commonNamesMap = buildCommonNamesMap(commonNamesData);
    const ecologyMap = buildEcologyMap(ecologyData);
    console.log(`✅ Maps built`);

    // Step 3: Transform and merge data
    console.log('\n🔄 Step 3: Transforming and merging data...');
    const transformedSpecies = transformSpeciesData(
      speciesData,
      countryMap,
      faoMap,
      commonNamesMap,
      ecologyMap
    );
    console.log(`✅ Transformed ${transformedSpecies.length.toLocaleString()} species`);

    // Step 4: Load into DynamoDB (in batches)
    console.log('\n📤 Step 4: Loading into DynamoDB...');
    await loadSpeciesTable(transformedSpecies);
    
    console.log('\n📤 Step 5: Building index tables...');
    await buildCountryIndex(transformedSpecies);
    await buildFAOIndex(transformedSpecies);
    console.log('✅ All tables loaded');

    // Step 6: Update metadata
    const duration = Math.round((Date.now() - startTime) / 1000);
    await updateSyncMetadata('success', transformedSpecies.length, duration);

    console.log(`\n🎉 Sync complete!`);
    console.log(`   Duration: ${duration}s (${Math.floor(duration / 60)}m ${duration % 60}s)`);
    console.log(`   Species loaded: ${transformedSpecies.length.toLocaleString()}`);

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        message: `Synced ${transformedSpecies.length} species in ${duration}s`,
        stats: {
          species: transformedSpecies.length,
          country_records: countryData.length,
          fao_records: faoData.length,
          common_names: commonNamesData.length,
          ecology_records: ecologyData.length,
          duration_seconds: duration,
        },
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
 * Read JSON file from S3
 */
async function readJSONFromS3<T>(filename: string): Promise<T> {
  const key = `${S3_PREFIX}${filename}`;
  
  console.log(`   Reading s3://${S3_BUCKET}/${key}...`);

  try {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
      })
    );

    const bodyString = await response.Body!.transformToString();
    const data = JSON.parse(bodyString);
    
    return data as T;
  } catch (error) {
    console.error(`   ❌ Error reading ${filename}:`, error);
    throw new Error(`Failed to read ${filename} from S3: ${error}`);
  }
}

/**
 * Build country lookup map
 */
function buildCountryMap(data: CountryRow[]): Map<number, string[]> {
  const map = new Map<number, string[]>();

  for (const row of data) {
    if (!map.has(row.SpecCode)) {
      map.set(row.SpecCode, []);
    }

    const isoCode = convertCountryCode(row.C_Code);
    if (isoCode && !map.get(row.SpecCode)!.includes(isoCode)) {
      map.get(row.SpecCode)!.push(isoCode);
    }
  }

  return map;
}

/**
 * Build FAO area lookup map
 */
function buildFAOMap(data: FAOAreaRow[]): Map<number, number[]> {
  const map = new Map<number, number[]>();

  for (const row of data) {
    if (!map.has(row.SpecCode)) {
      map.set(row.SpecCode, []);
    }
    if (!map.get(row.SpecCode)!.includes(row.AreaCode)) {
      map.get(row.SpecCode)!.push(row.AreaCode);
    }
  }

  return map;
}

/**
 * Build common names lookup map
 */
function buildCommonNamesMap(data: CommonNameRow[]): Map<number, string[]> {
  const map = new Map<number, string[]>();

  for (const row of data) {
    if (!map.has(row.SpecCode)) {
      map.set(row.SpecCode, []);
    }
    if (row.ComName && !map.get(row.SpecCode)!.includes(row.ComName)) {
      map.get(row.SpecCode)!.push(row.ComName);
    }
  }

  return map;
}

/**
 * Build ecology lookup map
 */
function buildEcologyMap(data: EcologyRow[]): Map<number, EcologyRow> {
  const map = new Map<number, EcologyRow>();

  for (const row of data) {
    if (!map.has(row.SpecCode)) {
      map.set(row.SpecCode, row);
    }
  }

  return map;
}

/**
 * Convert FishBase numeric country code to ISO alpha-2
 */
function convertCountryCode(numericCode: string): string | null {
  // ISO 3166-1 numeric to alpha-2 mapping (common codes)
  const codeMap: Record<string, string> = {
    '8': 'AL',    // Albania
    '12': 'DZ',   // Algeria
    '20': 'AD',   // Andorra
    '24': 'AO',   // Angola
    '28': 'AG',   // Antigua and Barbuda
    '32': 'AR',   // Argentina
    '36': 'AU',   // Australia
    '40': 'AT',   // Austria
    '44': 'BS',   // Bahamas
    '48': 'BH',   // Bahrain
    '50': 'BD',   // Bangladesh
    '52': 'BB',   // Barbados
    '56': 'BE',   // Belgium
    '64': 'BT',   // Bhutan
    '68': 'BO',   // Bolivia
    '70': 'BA',   // Bosnia
    '72': 'BW',   // Botswana
    '76': 'BR',   // Brazil
    '96': 'BN',   // Brunei
    '100': 'BG',  // Bulgaria
    '116': 'KH',  // Cambodia
    '120': 'CM',  // Cameroon
    '124': 'CA',  // Canada
    '132': 'CV',  // Cape Verde
    '144': 'LK',  // Sri Lanka
    '152': 'CL',  // Chile
    '156': 'CN',  // China
    '170': 'CO',  // Colombia
    '188': 'CR',  // Costa Rica
    '191': 'HR',  // Croatia
    '192': 'CU',  // Cuba
    '196': 'CY',  // Cyprus
    '203': 'CZ',  // Czech Republic
    '208': 'DK',  // Denmark
    '214': 'DO',  // Dominican Republic
    '218': 'EC',  // Ecuador
    '818': 'EG',  // Egypt
    '222': 'SV',  // El Salvador
    '233': 'EE',  // Estonia
    '231': 'ET',  // Ethiopia
    '242': 'FJ',  // Fiji
    '246': 'FI',  // Finland
    '250': 'FR',  // France
    '266': 'GA',  // Gabon
    '268': 'GE',  // Georgia
    '276': 'DE',  // Germany
    '288': 'GH',  // Ghana
    '300': 'GR',  // Greece
    '304': 'GL',  // Greenland
    '320': 'GT',  // Guatemala
    '324': 'GN',  // Guinea
    '332': 'HT',  // Haiti
    '340': 'HN',  // Honduras
    '344': 'HK',  // Hong Kong
    '348': 'HU',  // Hungary
    '352': 'IS',  // Iceland
    '356': 'IN',  // India
    '360': 'ID',  // Indonesia
    '364': 'IR',  // Iran
    '368': 'IQ',  // Iraq
    '372': 'IE',  // Ireland
    '376': 'IL',  // Israel
    '380': 'IT',  // Italy
    '388': 'JM',  // Jamaica
    '392': 'JP',  // Japan
    '400': 'JO',  // Jordan
    '404': 'KE',  // Kenya
    '408': 'KP',  // North Korea
    '410': 'KR',  // South Korea
    '414': 'KW',  // Kuwait
    '422': 'LB',  // Lebanon
    '428': 'LV',  // Latvia
    '430': 'LR',  // Liberia
    '434': 'LY',  // Libya
    '440': 'LT',  // Lithuania
    '442': 'LU',  // Luxembourg
    '450': 'MG',  // Madagascar
    '458': 'MY',  // Malaysia
    '462': 'MV',  // Maldives
    '470': 'MT',  // Malta
    '484': 'MX',  // Mexico
    '498': 'MD',  // Moldova
    '504': 'MA',  // Morocco
    '508': 'MZ',  // Mozambique
    '512': 'OM',  // Oman
    '516': 'NA',  // Namibia
    '528': 'NL',  // Netherlands
    '554': 'NZ',  // New Zealand
    '562': 'NE',  // Niger
    '566': 'NG',  // Nigeria
    '578': 'NO',  // Norway
    '586': 'PK',  // Pakistan
    '591': 'PA',  // Panama
    '598': 'PG',  // Papua New Guinea
    '600': 'PY',  // Paraguay
    '604': 'PE',  // Peru
    '608': 'PH',  // Philippines
    '616': 'PL',  // Poland
    '620': 'PT',  // Portugal
    '630': 'PR',  // Puerto Rico
    '634': 'QA',  // Qatar
    '642': 'RO',  // Romania
    '643': 'RU',  // Russia
    '682': 'SA',  // Saudi Arabia
    '686': 'SN',  // Senegal
    '688': 'RS',  // Serbia
    '690': 'SC',  // Seychelles
    '702': 'SG',  // Singapore
    '703': 'SK',  // Slovakia
    '705': 'SI',  // Slovenia
    '710': 'ZA',  // South Africa
    '724': 'ES',  // Spain
    '752': 'SE',  // Sweden
    '756': 'CH',  // Switzerland
    '760': 'SY',  // Syria
    '764': 'TH',  // Thailand
    '768': 'TG',  // Togo
    '780': 'TT',  // Trinidad and Tobago
    '788': 'TN',  // Tunisia
    '792': 'TR',  // Turkey
    '784': 'AE',  // UAE
    '826': 'GB',  // United Kingdom
    '834': 'TZ',  // Tanzania
    '840': 'US',  // United States
    '858': 'UY',  // Uruguay
    '862': 'VE',  // Venezuela
    '704': 'VN',  // Vietnam
    '887': 'YE',  // Yemen
    '894': 'ZM',  // Zambia
    '716': 'ZW',  // Zimbabwe
  };

  return codeMap[numericCode] || null;
}

/**
 * Transform species data with joined information
 */
function transformSpeciesData(
  species: SpeciesRow[],
  countryMap: Map<number, string[]>,
  faoMap: Map<number, number[]>,
  commonNamesMap: Map<number, string[]>,
  ecologyMap: Map<number, EcologyRow>
): FishSpecies[] {
  const transformed: FishSpecies[] = [];

  for (const row of species) {
    const scientificName = `${row.Genus} ${row.Species}`;
    const commonName = row.FBname || scientificName;
    const countries = countryMap.get(row.SpecCode) || [];
    const faoAreas = faoMap.get(row.SpecCode) || [];

    // Only include species with distribution data
    if (countries.length === 0 && faoAreas.length === 0) {
      continue; // Skip species without location data
    }

    transformed.push({
      scientific_name: scientificName,
      common_name: commonName,
      family: row.Family || 'Unknown',
      genus: row.Genus,
      species: row.Species,
      spec_code: row.SpecCode,

      order: row.Order,
      class: row.Class,

      water_type: determineWaterType(row),
      habitat: row.DemersPelag || 'unknown',
      depth_min: row.DepthRangeShallow,
      depth_max: row.DepthRangeDeep,

      countries,
      fao_areas: faoAreas,

      max_length_cm: row.Length,
      max_weight_kg: row.Weight,
      common_length_cm: row.CommonLength,

      vulnerability: row.Vulnerability,
      is_dangerous:
        row.Dangerous === 'dangerous' ||
        row.Dangerous === 'traumatogenic' ||
        row.Dangerous === 'venomous',
      is_toxic: row.Dangerous === 'poisonous to eat',
      importance: row.Importance,

      fishbase_url: `https://www.fishbase.se/summary/${row.SpecCode}`,
      image_url: row.Pic
        ? `https://www.fishbase.se/images/species/${row.Pic}`
        : undefined,

      last_updated: new Date().toISOString(),
      data_quality: 'verified',
    });
  }

  return transformed;
}

/**
 * Load species into main table (batched)
 */
async function loadSpeciesTable(species: FishSpecies[]): Promise<void> {
  console.log(`   Loading ${species.length.toLocaleString()} species into ${TABLES.SPECIES}...`);

  const batchSize = 25; // DynamoDB batch limit
  let loaded = 0;

  for (let i = 0; i < species.length; i += batchSize) {
    const batch = species.slice(i, i + batchSize);
    await batchWriteItems(TABLES.SPECIES, batch);
    
    loaded += batch.length;
    
    // Progress update every 1000 items
    if (loaded % 1000 === 0 || loaded === species.length) {
      console.log(`   Progress: ${loaded.toLocaleString()}/${species.length.toLocaleString()} species (${Math.round((loaded / species.length) * 100)}%)`);
    }
  }

  console.log(`   ✅ Loaded species table`);
}

/**
 * Build country index table (batched)
 */
async function buildCountryIndex(species: FishSpecies[]): Promise<void> {
  console.log(`   Building country index...`);

  const indexItems: any[] = [];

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

  console.log(`   Creating ${indexItems.length.toLocaleString()} country index entries...`);

  let loaded = 0;
  const batchSize = 25;

  for (let i = 0; i < indexItems.length; i += batchSize) {
    const batch = indexItems.slice(i, i + batchSize);
    await batchWriteItems(TABLES.COUNTRY, batch);
    
    loaded += batch.length;
    
    if (loaded % 5000 === 0 || loaded === indexItems.length) {
      console.log(`   Progress: ${loaded.toLocaleString()}/${indexItems.length.toLocaleString()} entries (${Math.round((loaded / indexItems.length) * 100)}%)`);
    }
  }

  console.log(`   ✅ Built country index`);
}

/**
 * Build FAO area index table (batched)
 */
async function buildFAOIndex(species: FishSpecies[]): Promise<void> {
  console.log(`   Building FAO area index...`);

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

  console.log(`   Creating ${indexItems.length.toLocaleString()} FAO index entries...`);

  let loaded = 0;
  const batchSize = 25;

  for (let i = 0; i < indexItems.length; i += batchSize) {
    const batch = indexItems.slice(i, i + batchSize);
    await batchWriteItems(TABLES.FAO, batch);
    
    loaded += batch.length;
    
    if (loaded % 5000 === 0 || loaded === indexItems.length) {
      console.log(`   Progress: ${loaded.toLocaleString()}/${indexItems.length.toLocaleString()} entries (${Math.round((loaded / indexItems.length) * 100)}%)`);
    }
  }

  console.log(`   ✅ Built FAO index`);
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
    error_message: error
      ? error instanceof Error
        ? error.message
        : String(error)
      : undefined,
  };

  await putItem(TABLES.METADATA, metadata);
  console.log('   ✅ Updated sync metadata');
}
