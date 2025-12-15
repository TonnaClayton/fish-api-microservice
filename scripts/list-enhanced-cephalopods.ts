/**
 * List Enhanced Cephalopods in DynamoDB
 * 
 * Shows which cephalopod species already have enhanced data (description, enhanced_metadata)
 * Useful for verifying what was saved before hitting quota limits.
 * 
 * Usage:
 *   npx tsx scripts/list-enhanced-cephalopods.ts [--stage=prod]
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

const AWS_REGION = process.env.AWS_REGION || 'eu-central-1';
const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;

const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

interface EnhancedSpecies {
  scientific_name: string;
  common_name?: string;
  has_description: boolean;
  has_enhanced_metadata: boolean;
  description_preview?: string;
}

async function listEnhancedCephalopods() {
  console.log('\n🔍 Querying DynamoDB for Enhanced Cephalopods');
  console.log('='.repeat(60));
  console.log(`Table: ${TABLE_NAME}`);
  console.log(`Region: ${AWS_REGION}`);
  console.log('='.repeat(60));

  try {
    const enhancedSpecies: EnhancedSpecies[] = [];
    let lastEvaluatedKey: any = undefined;
    let totalScanned = 0;

    // Scan in batches (DynamoDB returns up to 1MB per scan)
    do {
      const command = new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'species_type = :type AND (attribute_exists(description) OR attribute_exists(enhanced_metadata))',
        ExpressionAttributeValues: {
          ':type': 'cephalopod'
        },
        ProjectionExpression: 'scientific_name, common_name, description, enhanced_metadata',
        ExclusiveStartKey: lastEvaluatedKey
      });

      const result = await docClient.send(command);
      totalScanned += result.ScannedCount || 0;

      if (result.Items) {
        for (const item of result.Items) {
          enhancedSpecies.push({
            scientific_name: item.scientific_name as string,
            common_name: item.common_name as string | undefined,
            has_description: !!item.description,
            has_enhanced_metadata: !!item.enhanced_metadata,
            description_preview: item.description 
              ? (item.description as string).substring(0, 80) + '...' 
              : undefined
          });
        }
      }

      lastEvaluatedKey = result.LastEvaluatedKey;
      
      if (lastEvaluatedKey) {
        process.stdout.write(`\r   Scanned ${totalScanned} items, found ${enhancedSpecies.length} enhanced cephalopods...`);
      }
    } while (lastEvaluatedKey);

    console.log(`\n\n📊 Results:`);
    console.log(`   Total scanned: ${totalScanned} items`);
    console.log(`   Enhanced cephalopods found: ${enhancedSpecies.length}`);
    console.log(`   With description: ${enhancedSpecies.filter(s => s.has_description).length}`);
    console.log(`   With enhanced_metadata: ${enhancedSpecies.filter(s => s.has_enhanced_metadata).length}`);

    if (enhancedSpecies.length === 0) {
      console.log('\n⚠️  No enhanced cephalopods found in database.');
      console.log('   This means either:');
      console.log('   1. No species have been enhanced yet');
      console.log('   2. The script crashed before saving any data');
      return;
    }

    // Sort alphabetically
    enhancedSpecies.sort((a, b) => a.scientific_name.localeCompare(b.scientific_name));

    // Show summary
    console.log('\n📋 Enhanced Species List:');
    console.log('-'.repeat(60));
    
    const showDetails = enhancedSpecies.length <= 50;
    
    enhancedSpecies.forEach((species, index) => {
      const status = [];
      if (species.has_description) status.push('📝 desc');
      if (species.has_enhanced_metadata) status.push('✨ meta');
      
      if (showDetails) {
        console.log(`${(index + 1).toString().padStart(4)}. ${species.scientific_name}`);
        if (species.common_name && species.common_name !== species.scientific_name) {
          console.log(`      Common: ${species.common_name}`);
        }
        console.log(`      Status: ${status.join(', ')}`);
        if (species.description_preview) {
          console.log(`      Preview: ${species.description_preview}`);
        }
        console.log('');
      } else {
        // Compact format for large lists
        console.log(`${(index + 1).toString().padStart(4)}. ${species.scientific_name.padEnd(40)} ${status.join(' ')}`);
      }
    });

    if (!showDetails) {
      console.log('\n💡 Showing compact format (50+ species).');
      console.log('   Use --verbose to see full details for each species.');
    }

    // Export to JSON option
    if (process.argv.includes('--json')) {
      const fs = await import('fs');
      const outputFile = `enhanced-cephalopods-${STAGE}-${Date.now()}.json`;
      fs.writeFileSync(outputFile, JSON.stringify(enhancedSpecies, null, 2));
      console.log(`\n💾 Exported to: ${outputFile}`);
    }

    // Show first few examples with full details
    if (enhancedSpecies.length > 0 && enhancedSpecies.length <= 10) {
      console.log('\n📄 Sample Enhanced Data:');
      console.log('-'.repeat(60));
      const sample = enhancedSpecies[0];
      console.log(`Scientific Name: ${sample.scientific_name}`);
      if (sample.common_name) {
        console.log(`Common Name: ${sample.common_name}`);
      }
      console.log(`Has Description: ${sample.has_description}`);
      console.log(`Has Enhanced Metadata: ${sample.has_enhanced_metadata}`);
    }

  } catch (error: any) {
    if (error.name === 'ResourceNotFoundException') {
      console.error(`\n❌ Table ${TABLE_NAME} not found`);
      console.error('   Make sure the table exists and the stage is correct.');
    } else {
      console.error('\n❌ Error:', error.message);
      console.error('   Full error:', error);
    }
    process.exit(1);
  }
}

listEnhancedCephalopods();

