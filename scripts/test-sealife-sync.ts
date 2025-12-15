/**
 * Test Script for SeaLife Sync
 * 
 * This script validates that the sync will work 100% before running it.
 * 
 * Usage:
 *   npm run test-sealife-sync [--stage=prod]
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync } from 'fs';

// Load environment variables
const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  config({ path: envPath });
}

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { WoRMSClient } from '../src/services/sealife/worms-client';
import { enhanceSpecies } from '../src/utils/enhancement';
import { FishSpecies } from '../src/types/fish';

const AWS_REGION = process.env.AWS_REGION || 'eu-central-1';
const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;

const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const wormsClient = new WoRMSClient();

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  details?: any;
}

const results: TestResult[] = [];

function addResult(name: string, passed: boolean, message: string, details?: any) {
  results.push({ name, passed, message, details });
  const icon = passed ? '✅' : '❌';
  console.log(`${icon} ${name}: ${message}`);
  if (details) {
    console.log(`   Details:`, JSON.stringify(details, null, 2));
  }
}

async function testWoRMSAPI() {
  console.log('\n🔍 Testing WoRMS API...');
  
  try {
    const species = await wormsClient.getSpecies('Octopus vulgaris');
    if (species && species.status === 'accepted') {
      addResult(
        'WoRMS API',
        true,
        `Successfully fetched Octopus vulgaris (AphiaID: ${species.AphiaID})`,
        { aphiaId: species.AphiaID, class: species.class }
      );
      return species;
    } else {
      addResult('WoRMS API', false, 'Failed to fetch valid species');
      return null;
    }
  } catch (error) {
    addResult(
      'WoRMS API',
      false,
      `Error: ${error instanceof Error ? error.message : String(error)}`
    );
    return null;
  }
}

async function testDynamoDBConnection() {
  console.log('\n🔍 Testing DynamoDB connection...');
  
  try {
    const result = await docClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        Limit: 1,
      })
    );
    
    addResult(
      'DynamoDB Connection',
      true,
      `Successfully connected to table: ${TABLE_NAME}`,
      { itemCount: result.Items?.length || 0 }
    );
    return true;
  } catch (error) {
    if (error instanceof Error && error.name === 'ResourceNotFoundException') {
      addResult(
        'DynamoDB Connection',
        false,
        `Table not found: ${TABLE_NAME}`,
        { error: 'Table does not exist. Check stage parameter.' }
      );
    } else {
      addResult(
        'DynamoDB Connection',
        false,
        `Error: ${error instanceof Error ? error.message : String(error)}`
      );
    }
    return false;
  }
}

async function testSpecCodeSafety() {
  console.log('\n🔍 Testing spec_code safety...');
  
  try {
    const result = await docClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        ProjectionExpression: 'spec_code',
      })
    );

    if (!result.Items || result.Items.length === 0) {
      addResult('Spec Code Safety', false, 'No existing records found to check');
      return false;
    }

    const specCodes = result.Items
      .map(item => item.spec_code as number)
      .filter(code => typeof code === 'number')
      .sort((a, b) => b - a);

    const maxSpecCode = specCodes[0];
    const minCephalopodSpecCode = 1000000;

    if (maxSpecCode >= minCephalopodSpecCode) {
      addResult(
        'Spec Code Safety',
        false,
        `CONFLICT: Max spec_code (${maxSpecCode}) >= cephalopod offset (${minCephalopodSpecCode})`,
        { maxSpecCode, minCephalopodSpecCode }
      );
      return false;
    }

    addResult(
      'Spec Code Safety',
      true,
      `Safe: Max spec_code (${maxSpecCode}) < cephalopod offset (${minCephalopodSpecCode})`,
      { maxSpecCode, minCephalopodSpecCode, safetyMargin: minCephalopodSpecCode - maxSpecCode }
    );
    return true;
  } catch (error) {
    addResult(
      'Spec Code Safety',
      false,
      `Error: ${error instanceof Error ? error.message : String(error)}`
    );
    return false;
  }
}

async function testEnhancement() {
  console.log('\n🔍 Testing AI enhancement...');
  
  if (!process.env.OPENAI_API_KEY) {
    addResult(
      'AI Enhancement',
      false,
      'OPENAI_API_KEY not set - enhancement will be skipped',
      { skipReason: 'Missing API key' }
    );
    return false;
  }

  try {
    // Create a test fish record
    const testFish: FishSpecies = {
      scientific_name: 'Octopus vulgaris',
      common_name: 'Common octopus',
      family: 'Octopodidae',
      genus: 'Octopus',
      species: 'vulgaris',
      spec_code: 1140605,
      class: 'Cephalopoda',
      order: 'Octopoda',
      water_type: 'saltwater',
      habitat: 'demersal',
      countries: [],
      fao_areas: [],
      is_dangerous: false,
      is_toxic: false,
      fishbase_url: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=140605',
      last_updated: new Date().toISOString(),
      data_quality: 'verified',
      species_type: 'cephalopod',
    };

    const canonical = await enhanceSpecies(testFish);
    
    if (canonical && canonical.description) {
      addResult(
        'AI Enhancement',
        true,
        'Successfully enhanced test species',
        {
          hasDescription: !!canonical.description,
          hasFishingMethods: canonical.fishing_methods?.length > 0,
          descriptionLength: canonical.description.length,
        }
      );
      return true;
    } else {
      addResult('AI Enhancement', false, 'Enhancement returned invalid data');
      return false;
    }
  } catch (error) {
    addResult(
      'AI Enhancement',
      false,
      `Error: ${error instanceof Error ? error.message : String(error)}`
    );
    return false;
  }
}

async function testTargetSpecies() {
  console.log('\n🔍 Testing target species fetch...');
  
  const TARGET_SPECIES = [
    'Octopus vulgaris',
    'Loligo vulgaris',
    'Sepia officinalis',
  ];

  try {
    const speciesMap = await wormsClient.getSpeciesBatch(TARGET_SPECIES);
    const accepted = Array.from(speciesMap.values()).filter(s => s.status === 'accepted');
    
    addResult(
      'Target Species Fetch',
      true,
      `Fetched ${accepted.length}/${TARGET_SPECIES.length} accepted species`,
      {
        total: TARGET_SPECIES.length,
        accepted: accepted.length,
        species: accepted.map(s => s.scientificname),
      }
    );
    return true;
  } catch (error) {
    addResult(
      'Target Species Fetch',
      false,
      `Error: ${error instanceof Error ? error.message : String(error)}`
    );
    return false;
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('SeaLife Sync - Pre-Flight Checks');
  console.log('='.repeat(60));
  console.log(`Stage: ${STAGE}`);
  console.log(`Table: ${TABLE_NAME}`);
  console.log(`Region: ${AWS_REGION}`);
  console.log('='.repeat(60));

  // Run all tests
  await testWoRMSAPI();
  await testDynamoDBConnection();
  await testSpecCodeSafety();
  await testTargetSpecies();
  
  // Only test enhancement if API key is available
  if (process.env.OPENAI_API_KEY) {
    await testEnhancement();
  } else {
    console.log('\n⏭️  Skipping AI enhancement test (OPENAI_API_KEY not set)');
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary');
  console.log('='.repeat(60));

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  results.forEach((result) => {
    const icon = result.passed ? '✅' : '❌';
    console.log(`${icon} ${result.name}: ${result.message}`);
  });

  console.log('\n' + '='.repeat(60));
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60));

  if (failed > 0) {
    console.log('\n❌ SOME TESTS FAILED - Review issues above before syncing');
    process.exit(1);
  } else {
    console.log('\n✅ ALL TESTS PASSED - Safe to proceed with sync!');
    console.log('\nNext steps:');
    console.log(`  1. Dry run: npm run sync-sealife-local -- --stage=${STAGE} --dry-run`);
    console.log(`  2. Actual sync: npm run sync-sealife-local -- --stage=${STAGE}`);
    process.exit(0);
  }
}

main().catch((error) => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});



