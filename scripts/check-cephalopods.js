/**
 * Script to check if cephalopods exist in DynamoDB
 * Run: node scripts/check-cephalopods.js
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const STAGE = process.env.STAGE || 'dev';
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;
const REGION = process.env.AWS_REGION || 'eu-central-1';

const client = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(client);

async function checkCephalopods() {
  console.log(`🔍 Checking for cephalopods in table: ${TABLE_NAME}`);
  console.log(`   Region: ${REGION}`);
  console.log(`   Stage: ${STAGE}\n`);

  // Check for common cephalopod genera
  const cephalopodGenera = [
    'Octopus',
    'Loligo',
    'Sepia',
    'Sepioteuthis',
    'Eledone',
    'Illex',
    'Todarodes',
    'Dosidicus',
    'Loliolus',
    'Alloteuthis'
  ];

  const results = {};

  for (const genus of cephalopodGenera) {
    try {
      console.log(`Checking for ${genus}...`);
      
      const command = new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'contains(scientific_name, :genus)',
        ExpressionAttributeValues: {
          ':genus': genus
        },
        Limit: 10
      });

      const response = await docClient.send(command);
      
      if (response.Items && response.Items.length > 0) {
        results[genus] = response.Items.length;
        console.log(`  ✅ Found ${response.Items.length} species`);
        response.Items.slice(0, 3).forEach(item => {
          console.log(`     - ${item.scientific_name} (${item.common_name})`);
        });
      } else {
        results[genus] = 0;
        console.log(`  ❌ Not found`);
      }
    } catch (error) {
      if (error.name === 'ResourceNotFoundException') {
        console.error(`  ⚠️  Table not found: ${TABLE_NAME}`);
        console.error(`      Make sure the table exists and AWS credentials are configured.`);
        console.error(`      Run: aws dynamodb list-tables --region ${REGION}`);
        results[genus] = 'table_not_found';
      } else {
        console.error(`  ⚠️  Error checking ${genus}:`, error.message);
        results[genus] = 'error';
      }
    }
  }

  // Check what classes exist
  console.log(`\n📊 Checking taxonomic classes in database...`);
  try {
    const classCommand = new ScanCommand({
      TableName: TABLE_NAME,
      ProjectionExpression: '#class',
      ExpressionAttributeNames: {
        '#class': 'class'
      },
      Limit: 1000
    });

    const classResponse = await docClient.send(classCommand);
    const classes = {};
    
    if (classResponse.Items) {
      classResponse.Items.forEach(item => {
        const className = item.class || 'Unknown';
        classes[className] = (classes[className] || 0) + 1;
      });
    }

    console.log('\nTaxonomic classes found:');
    Object.entries(classes)
      .sort((a, b) => b[1] - a[1])
      .forEach(([className, count]) => {
        console.log(`  ${className}: ${count} species`);
      });
  } catch (error) {
    if (error.name === 'ResourceNotFoundException') {
      console.error(`⚠️  Table not found: ${TABLE_NAME}`);
      console.error(`    Cannot check classes - table doesn't exist.`);
    } else {
      console.error('Error checking classes:', error.message);
    }
  }

  // Sample a few species to see what's in the database
  console.log('\n🔍 Sampling species from database...');
  try {
    const sampleCommand = new ScanCommand({
      TableName: TABLE_NAME,
      Limit: 5
    });

    const sampleResponse = await docClient.send(sampleCommand);
    
    if (sampleResponse.Items && sampleResponse.Items.length > 0) {
      console.log('\nSample species found:');
      sampleResponse.Items.forEach((item, idx) => {
        console.log(`\n${idx + 1}. ${item.scientific_name || 'N/A'}`);
        console.log(`   Common name: ${item.common_name || 'N/A'}`);
        console.log(`   Class: ${item.class || 'Unknown'}`);
        console.log(`   Order: ${item.order || 'Unknown'}`);
        console.log(`   Family: ${item.family || 'Unknown'}`);
      });
    }
  } catch (error) {
    console.error('Error sampling species:', error.message);
  }

  // Summary
  console.log('\n📋 Summary:');
  const totalFound = Object.values(results).reduce((sum, count) => {
    return sum + (typeof count === 'number' ? count : 0);
  }, 0);

  if (totalFound === 0) {
    console.log('❌ No cephalopod species found in DynamoDB');
    console.log('   This confirms that FishBase only contains fish species.');
    console.log('   Cephalopods (mollusks) are not included in the database.');
    console.log('\n💡 Solution: To include cephalopods, integrate SeaLifeBase');
    console.log('   (companion database to FishBase for non-fish marine life).');
  } else {
    console.log(`✅ Found ${totalFound} cephalopod species`);
  }
}

checkCephalopods().catch(console.error);

