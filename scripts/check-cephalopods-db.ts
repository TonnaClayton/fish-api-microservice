import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

const dynamoClient = new DynamoDBClient({ region: 'eu-central-1' });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

async function checkCephalopods() {
  const TABLE_NAME = 'fish-api-microservice-species-prod';
  
  try {
    console.log(`\n🔍 Checking table: ${TABLE_NAME}`);
    
    // Scan for cephalopods (species_type = 'cephalopod')
    const command = new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'species_type = :type',
      ExpressionAttributeValues: {
        ':type': 'cephalopod'
      },
      Select: 'COUNT'
    });
    
    const result = await docClient.send(command);
    const count = result.Count || 0;
    console.log(`\n📊 Total cephalopod species in DynamoDB: ${count}`);
    
    // Also get a sample to see what's there
    const sampleCommand = new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'species_type = :type',
      ExpressionAttributeValues: {
        ':type': 'cephalopod'
      },
      Limit: 10
    });
    
    const sampleResult = await docClient.send(sampleCommand);
    if (sampleResult.Items && sampleResult.Items.length > 0) {
      console.log(`\n📋 Sample species found (showing ${sampleResult.Items.length}):`);
      sampleResult.Items.forEach((item: any, i: number) => {
        const hasDescription = item.description ? '✅' : '❌';
        console.log(`   ${i + 1}. ${item.scientific_name} ${hasDescription} enhanced`);
      });
    } else {
      console.log('\n⚠️  No cephalopod species found in database');
      console.log('   This means the script crashed before reaching Step 3 (DynamoDB write)');
    }
    
    if (count === 0) {
      console.log('\n💡 Explanation:');
      console.log('   The script writes to DynamoDB ONLY after all enhancements complete.');
      console.log('   Since you hit OpenAI quota during enhancement, the script never reached Step 3.');
      console.log('   No data was saved to the database.');
    }
    
  } catch (error: any) {
    if (error.name === 'ResourceNotFoundException') {
      console.log(`\n❌ Table ${TABLE_NAME} not found`);
      console.log('   Make sure the table exists and the stage is correct.');
    } else {
      console.error('\n❌ Error:', error.message);
      console.error('   Full error:', error);
    }
  }
}

checkCephalopods();

