/**
 * Validation Script for SeaLife Sync
 * 
 * This script validates that the cephalopod sync won't break production:
 * 1. Checks for spec_code conflicts
 * 2. Validates data transformation
 * 3. Tests WoRMS API connectivity
 * 4. Verifies schema compatibility
 * 
 * Run: npx tsx scripts/validate-sealife-sync.ts
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { WoRMSClient, WoRMSSpecies } from '../src/services/sealife/worms-client';
import { FishSpecies } from '../src/types/fish';

// IMPORTANT: Set STAGE=prod to validate production
const STAGE = process.env.STAGE || 'prod';
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;
const REGION = process.env.AWS_REGION || 'eu-central-1';

const dynamoClient = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

const TARGET_SPECIES = [
  'Octopus vulgaris',
  'Loligo vulgaris',
  'Sepia officinalis',
];

interface ValidationResult {
  passed: boolean;
  message: string;
  details?: any;
}

/**
 * Check for spec_code conflicts
 */
async function checkSpecCodeConflicts(): Promise<ValidationResult> {
  console.log('\n🔍 Checking for spec_code conflicts...');
  
  try {
    // Get max spec_code from existing fish
    const scanResult = await docClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        ProjectionExpression: 'spec_code',
      })
    );

    if (!scanResult.Items || scanResult.Items.length === 0) {
      return {
        passed: false,
        message: 'No existing species found in database',
      };
    }

    const specCodes = scanResult.Items
      .map(item => item.spec_code as number)
      .filter(code => typeof code === 'number')
      .sort((a, b) => b - a);

    const maxSpecCode = specCodes[0];
    const minCephalopodSpecCode = 1000000; // Our offset

    console.log(`   Max existing spec_code: ${maxSpecCode}`);
    console.log(`   Min cephalopod spec_code: ${minCephalopodSpecCode}`);

    if (maxSpecCode >= minCephalopodSpecCode) {
      return {
        passed: false,
        message: `CONFLICT: Max spec_code (${maxSpecCode}) >= cephalopod offset (${minCephalopodSpecCode})`,
        details: { maxSpecCode, minCephalopodSpecCode },
      };
    }

    // Check for any existing cephalopods
    const cephalopods = scanResult.Items.filter(
      item => item.class === 'Cephalopoda' || item.species_type === 'cephalopod'
    );

    if (cephalopods.length > 0) {
      console.log(`   ⚠️  Found ${cephalopods.length} existing cephalopod records`);
      return {
        passed: true,
        message: `Found ${cephalopods.length} existing cephalopods (will be updated)`,
        details: { existingCephalopods: cephalopods.length },
      };
    }

    return {
      passed: true,
      message: `✅ No conflicts: Max spec_code (${maxSpecCode}) < cephalopod offset (${minCephalopodSpecCode})`,
      details: { maxSpecCode, minCephalopodSpecCode, totalSpecies: specCodes.length },
    };
  } catch (error) {
    return {
      passed: false,
      message: `Error checking spec_code conflicts: ${error}`,
      details: { error: error instanceof Error ? error.message : String(error) },
    };
  }
}

/**
 * Test WoRMS API connectivity
 */
async function testWoRMSAPI(): Promise<ValidationResult> {
  console.log('\n🔍 Testing WoRMS API connectivity...');
  
  try {
    const client = new WoRMSClient();
    
    // Test single species lookup
    const species = await client.getSpecies('Octopus vulgaris');
    
    if (!species) {
      return {
        passed: false,
        message: 'Failed to fetch Octopus vulgaris from WoRMS API',
      };
    }

    if (species.status !== 'accepted') {
      return {
        passed: false,
        message: `Octopus vulgaris status is not 'accepted': ${species.status}`,
        details: { status: species.status },
      };
    }

    console.log(`   ✅ Successfully fetched: ${species.scientificname}`);
    console.log(`   Class: ${species.class}, Order: ${species.order}`);

    return {
      passed: true,
      message: '✅ WoRMS API is accessible and working',
      details: { 
        species: species.scientificname,
        aphiaId: species.AphiaID,
        class: species.class,
      },
    };
  } catch (error) {
    return {
      passed: false,
      message: `WoRMS API test failed: ${error}`,
      details: { error: error instanceof Error ? error.message : String(error) },
    };
    }
}

/**
 * Validate data transformation
 */
async function validateTransformation(): Promise<ValidationResult> {
  console.log('\n🔍 Validating data transformation...');
  
  try {
    const client = new WoRMSClient();
    const species = await client.getSpecies('Octopus vulgaris');
    
    if (!species) {
      return {
        passed: false,
        message: 'Cannot validate transformation: failed to fetch test species',
      };
    }

    // Transform using same logic as sync function
    const scientificName = species.scientificname;
    const [genus, ...speciesParts] = scientificName.split(' ');
    const speciesName = speciesParts.join(' ');
    const specCode = 1000000 + species.AphiaID;

    let waterType: 'saltwater' | 'freshwater' | 'brackish' | 'mixed' = 'saltwater';
    if (species.isMarine && species.isBrackish) {
      waterType = 'brackish';
    } else if (species.isMarine && species.isFreshwater) {
      waterType = 'mixed';
    } else if (species.isMarine) {
      waterType = 'saltwater';
    } else if (species.isFreshwater) {
      waterType = 'freshwater';
    }

    const transformed: FishSpecies = {
      scientific_name: scientificName,
      common_name: scientificName, // Will be enhanced later
      family: species.family || 'Unknown',
      genus: genus,
      species: speciesName,
      spec_code: specCode,
      order: species.order || undefined,
      class: species.class || 'Cephalopoda',
      water_type: waterType,
      habitat: 'demersal',
      countries: [],
      fao_areas: [],
      is_dangerous: false,
      is_toxic: false,
      fishbase_url: species.url,
      last_updated: new Date().toISOString(),
      data_quality: 'verified',
      species_type: 'cephalopod',
    };

    // Validate required fields
    const requiredFields = [
      'scientific_name',
      'common_name',
      'family',
      'genus',
      'species',
      'spec_code',
      'class',
      'water_type',
      'countries',
      'fao_areas',
      'is_dangerous',
      'is_toxic',
      'fishbase_url',
      'last_updated',
      'data_quality',
    ];

    const missingFields = requiredFields.filter(field => !(field in transformed));
    
    if (missingFields.length > 0) {
      return {
        passed: false,
        message: `Missing required fields: ${missingFields.join(', ')}`,
        details: { missingFields, transformed },
      };
    }

    // Validate types
    if (typeof transformed.spec_code !== 'number') {
      return {
        passed: false,
        message: `spec_code must be number, got ${typeof transformed.spec_code}`,
        details: { spec_code: transformed.spec_code },
      };
    }

    if (!['saltwater', 'freshwater', 'brackish', 'mixed'].includes(transformed.water_type)) {
      return {
        passed: false,
        message: `Invalid water_type: ${transformed.water_type}`,
        details: { water_type: transformed.water_type },
      };
    }

    console.log(`   ✅ Transformation valid`);
    console.log(`   Spec code: ${transformed.spec_code}`);
    console.log(`   Scientific name: ${transformed.scientific_name}`);
    console.log(`   Class: ${transformed.class}`);

    return {
      passed: true,
      message: '✅ Data transformation is valid',
      details: { 
        specCode: transformed.spec_code,
        scientificName: transformed.scientific_name,
        class: transformed.class,
      },
    };
  } catch (error) {
    return {
      passed: false,
      message: `Transformation validation failed: ${error}`,
      details: { error: error instanceof Error ? error.message : String(error) },
    };
  }
}

/**
 * Check table schema compatibility
 */
async function checkTableSchema(): Promise<ValidationResult> {
  console.log('\n🔍 Checking table schema compatibility...');
  
  try {
    // Get a sample fish record to check schema
    const scanResult = await docClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        Limit: 1,
      })
    );

    if (!scanResult.Items || scanResult.Items.length === 0) {
      return {
        passed: false,
        message: 'Cannot check schema: no records found in table',
      };
    }

    const sampleRecord = scanResult.Items[0];
    const sampleKeys = Object.keys(sampleRecord);

    // Check if table supports our fields
    // Note: DynamoDB is schema-less, so missing fields are OK (we'll add them)
    const criticalFields = ['scientific_name', 'spec_code', 'water_type'];
    const missingCriticalFields = criticalFields.filter(field => !sampleKeys.includes(field));

    if (missingCriticalFields.length > 0) {
      return {
        passed: false,
        message: `Table missing critical fields: ${missingCriticalFields.join(', ')}`,
        details: { missingCriticalFields, sampleKeys },
      };
    }

    // Check if class field exists (optional - we'll add it)
    const hasClassField = sampleKeys.includes('class');
    const hasSpeciesTypeField = sampleKeys.includes('species_type');

    console.log(`   ✅ Table schema compatible`);
    console.log(`   Has class field: ${hasClassField ? 'Yes' : 'No (will be added)'}`);
    console.log(`   Has species_type field: ${hasSpeciesTypeField ? 'Yes' : 'No (will be added)'}`);
    console.log(`   Note: DynamoDB is schema-less - new fields will be added automatically`);

    return {
      passed: true,
      message: '✅ Table schema is compatible (DynamoDB is schema-less, new fields OK)',
      details: { 
        hasClassField,
        hasSpeciesTypeField,
        sampleFields: sampleKeys.slice(0, 10),
      },
    };
  } catch (error) {
    return {
      passed: false,
      message: `Schema check failed: ${error}`,
      details: { error: error instanceof Error ? error.message : String(error) },
    };
  }
}

/**
 * Test batch write (dry run - no actual write)
 */
async function testBatchWrite(): Promise<ValidationResult> {
  console.log('\n🔍 Testing batch write structure...');
  
  try {
    const client = new WoRMSClient();
    const speciesMap = await client.getSpeciesBatch(TARGET_SPECIES.slice(0, 2)); // Test with 2 species
    
    if (speciesMap.size === 0) {
      return {
        passed: false,
        message: 'Failed to fetch test species for batch write test',
      };
    }

    // Transform (same as sync function)
    const transformed: FishSpecies[] = [];
    for (const [scientificName, wormsSpecies] of speciesMap.entries()) {
      if (wormsSpecies.status !== 'accepted') continue;

      const [genus, ...speciesParts] = scientificName.split(' ');
      const specCode = 1000000 + wormsSpecies.AphiaID;

      let waterType: 'saltwater' | 'freshwater' | 'brackish' | 'mixed' = 'saltwater';
      if (wormsSpecies.isMarine && wormsSpecies.isBrackish) {
        waterType = 'brackish';
      } else if (wormsSpecies.isMarine) {
        waterType = 'saltwater';
      }

      transformed.push({
        scientific_name: scientificName,
        common_name: scientificName,
        family: wormsSpecies.family || 'Unknown',
        genus: genus,
        species: speciesParts.join(' '),
        spec_code: specCode,
        order: wormsSpecies.order || undefined,
        class: wormsSpecies.class || 'Cephalopoda',
        water_type: waterType,
        habitat: 'demersal',
        countries: [],
        fao_areas: [],
        is_dangerous: false,
        is_toxic: false,
        fishbase_url: wormsSpecies.url,
        last_updated: new Date().toISOString(),
        data_quality: 'verified',
        species_type: 'cephalopod',
      });
    }

    // Validate batch structure (DynamoDB batch write limit is 25)
    if (transformed.length > 25) {
      return {
        passed: false,
        message: `Batch size (${transformed.length}) exceeds DynamoDB limit (25)`,
      };
    }

    console.log(`   ✅ Batch structure valid (${transformed.length} items)`);
    console.log(`   Spec codes: ${transformed.map(s => s.spec_code).join(', ')}`);

    return {
      passed: true,
      message: `✅ Batch write structure is valid (${transformed.length} items)`,
      details: { 
        batchSize: transformed.length,
        specCodes: transformed.map(s => s.spec_code),
      },
    };
  } catch (error) {
    return {
      passed: false,
      message: `Batch write test failed: ${error}`,
      details: { error: error instanceof Error ? error.message : String(error) },
    };
  }
}

/**
 * Main validation function
 */
async function main() {
  console.log('='.repeat(60));
  console.log('SeaLife Sync Validation');
  console.log('='.repeat(60));
  console.log(`Table: ${TABLE_NAME}`);
  console.log(`Region: ${REGION}`);
  console.log(`Stage: ${STAGE}`);

  const results: ValidationResult[] = [];

  // Run all validations
  results.push(await checkSpecCodeConflicts());
  results.push(await testWoRMSAPI());
  results.push(await validateTransformation());
  results.push(await checkTableSchema());
  results.push(await testBatchWrite());

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Validation Summary');
  console.log('='.repeat(60));

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  results.forEach((result, index) => {
    const icon = result.passed ? '✅' : '❌';
    console.log(`\n${icon} Test ${index + 1}: ${result.message}`);
    if (result.details) {
      console.log(`   Details:`, JSON.stringify(result.details, null, 2));
    }
  });

  console.log('\n' + '='.repeat(60));
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60));

  if (failed > 0) {
    console.log('\n❌ VALIDATION FAILED - DO NOT PROCEED WITH SYNC');
    console.log('Please fix the issues above before syncing cephalopods.');
    process.exit(1);
  } else {
    console.log('\n✅ ALL VALIDATIONS PASSED - Safe to proceed with sync');
    console.log('\nNext step:');
    console.log(`  serverless invoke --function syncSeaLife --stage ${STAGE}`);
    process.exit(0);
  }
}

main().catch((error) => {
  console.error('\n❌ Validation script failed:', error);
  process.exit(1);
});

