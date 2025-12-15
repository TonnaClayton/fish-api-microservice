/**
 * Test Script: Verify Cephalopods Appear in Search Results
 * 
 * Tests the Fish API endpoints to ensure cephalopods are returned
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync } from 'fs';

const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  config({ path: envPath });
}

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const AWS_REGION = process.env.AWS_REGION || 'eu-central-1';
const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';

const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const dynamodb = DynamoDBDocumentClient.from(dynamoClient);

const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;

// Test species (common cephalopods)
const TEST_SPECIES = [
  'Octopus vulgaris',
  'Loligo vulgaris',
  'Sepia officinalis',
  'Eledone moschata',
  'Illex coindetii',
];

async function testCephalopodSearch() {
  console.log('\n🔍 Testing Cephalopod Search Results');
  console.log('='.repeat(60));
  console.log(`Stage: ${STAGE}`);
  console.log(`Table: ${TABLE_NAME}`);
  console.log('='.repeat(60));

  // Test 1: Direct lookup by scientific name
  console.log('\n📋 Test 1: Direct Species Lookup');
  console.log('-'.repeat(60));
  
  for (const scientificName of TEST_SPECIES) {
    try {
      const result = await dynamodb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'scientific_name = :name',
          ExpressionAttributeValues: {
            ':name': scientificName,
          },
        })
      );

      if (result.Items && result.Items.length > 0) {
        const item = result.Items[0];
        const hasDistribution = (item.countries?.length || 0) > 0 || (item.fao_areas?.length || 0) > 0;
        const speciesType = item.species_type || (item.class === 'Cephalopoda' ? 'cephalopod' : 'fish');
        
        console.log(`✅ ${scientificName}`);
        console.log(`   - Species Type: ${speciesType}`);
        console.log(`   - Class: ${item.class || 'N/A'}`);
        console.log(`   - Countries: ${item.countries?.length || 0}`);
        console.log(`   - FAO Areas: ${item.fao_areas?.length || 0}`);
        console.log(`   - Has Distribution: ${hasDistribution ? 'YES' : 'NO'}`);
        console.log(`   - Description: ${item.description ? 'YES' : 'NO'}`);
      } else {
        console.log(`❌ ${scientificName} - NOT FOUND`);
      }
    } catch (error) {
      console.log(`⚠️  ${scientificName} - Error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Test 2: Search by country (Malta - Mediterranean) using country index table
  console.log('\n📋 Test 2: Search by Country (Malta)');
  console.log('-'.repeat(60));
  
  const COUNTRY_TABLE = `fish-api-microservice-by-country-${STAGE}`;
  
  try {
    // Query the country index table directly
    const result = await dynamodb.send(
      new QueryCommand({
        TableName: COUNTRY_TABLE,
        KeyConditionExpression: 'country_code = :country',
        ExpressionAttributeValues: {
          ':country': 'MT',
        },
        Limit: 20,
      })
    );

    const cephalopods = result.Items?.filter(item => 
      item.species_type === 'cephalopod' || item.class === 'Cephalopoda'
    ) || [];

    console.log(`✅ Found ${cephalopods.length} cephalopods in Malta (from country index)`);
    if (cephalopods.length > 0) {
      console.log(`   Examples:`);
      cephalopods.slice(0, 5).forEach(item => {
        console.log(`   - ${item.scientific_name} (${item.common_name})`);
      });
    } else {
      console.log(`   ⚠️  No cephalopods found in country index`);
      console.log(`   ℹ️  Total species found with MT: ${result.Items?.length || 0}`);
      if (result.Items && result.Items.length > 0) {
        console.log(`   ℹ️  Sample species: ${result.Items[0].scientific_name} (type: ${result.Items[0].species_type || 'unknown'})`);
      }
    }
  } catch (error) {
    console.log(`⚠️  Error searching by country: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Test 3: Count all cephalopods
  console.log('\n📋 Test 3: Total Cephalopod Count');
  console.log('-'.repeat(60));
  
  try {
    const result = await dynamodb.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'species_type = :type OR #class = :class',
        ExpressionAttributeNames: {
          '#class': 'class',
        },
        ExpressionAttributeValues: {
          ':type': 'cephalopod',
          ':class': 'Cephalopoda',
        },
        Select: 'COUNT',
      })
    );

    console.log(`✅ Total cephalopods in database: ${result.Count || 0}`);
  } catch (error) {
    console.log(`⚠️  Error counting cephalopods: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Test 4: Check distribution data quality
  console.log('\n📋 Test 4: Distribution Data Quality');
  console.log('-'.repeat(60));
  
  try {
    const result = await dynamodb.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'species_type = :type OR #class = :class',
        ExpressionAttributeNames: {
          '#class': 'class',
        },
        ExpressionAttributeValues: {
          ':type': 'cephalopod',
          ':class': 'Cephalopoda',
        },
        Limit: 100,
      })
    );

    const cephalopods = result.Items || [];
    const withCountries = cephalopods.filter(item => (item.countries?.length || 0) > 0);
    const withFAO = cephalopods.filter(item => (item.fao_areas?.length || 0) > 0);
    const withBoth = cephalopods.filter(item => 
      (item.countries?.length || 0) > 0 && (item.fao_areas?.length || 0) > 0
    );

    console.log(`✅ Sampled ${cephalopods.length} cephalopods:`);
    console.log(`   - With countries: ${withCountries.length} (${Math.round((withCountries.length / cephalopods.length) * 100)}%)`);
    console.log(`   - With FAO areas: ${withFAO.length} (${Math.round((withFAO.length / cephalopods.length) * 100)}%)`);
    console.log(`   - With both: ${withBoth.length} (${Math.round((withBoth.length / cephalopods.length) * 100)}%)`);
  } catch (error) {
    console.log(`⚠️  Error checking distribution: ${error instanceof Error ? error.message : String(error)}`);
  }

  console.log('\n' + '='.repeat(60));
  console.log('✅ Test Complete');
}

testCephalopodSearch().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

