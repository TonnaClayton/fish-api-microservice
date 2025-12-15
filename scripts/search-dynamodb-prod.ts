/**
 * Script to search DynamoDB production for a specific species
 * 
 * Usage:
 *   tsx scripts/search-dynamodb-prod.ts "Bathyteuthis abyssicola"
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import * as dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, "../.env") });

const AWS_REGION = process.env.AWS_REGION || "eu-central-1";
const DYNAMODB_TABLE_SPECIES = process.env.DYNAMODB_TABLE_SPECIES || "fish-api-microservice-species-prod";

const dynamoDb = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoDb);

async function searchSpecies(scientificName: string) {
  console.log(`🔍 Searching production DynamoDB for: ${scientificName}\n`);
  console.log(`📋 Configuration:`);
  console.log(`   Region: ${AWS_REGION}`);
  console.log(`   Table: ${DYNAMODB_TABLE_SPECIES}\n`);

  try {
    // First, try exact match
    const { Item: species } = await docClient.send(
      new GetCommand({
        TableName: DYNAMODB_TABLE_SPECIES,
        Key: {
          scientific_name: scientificName,
        },
      })
    );

    if (species) {
      console.log(`✅ Found species (exact match) in DynamoDB\n`);
      console.log("📊 Species Data:");
      console.log(JSON.stringify(species, null, 2));
      return;
    }

    console.log(`❌ Exact match not found. Trying partial matches...\n`);

    // Try partial matches - search for genus
    const genus = scientificName.split(' ')[0];
    console.log(`🔍 Searching for genus: ${genus}\n`);

    // First, check if there are any cephalopods in the table
    const cephalopodCheck = await docClient.send(
      new ScanCommand({
        TableName: DYNAMODB_TABLE_SPECIES,
        FilterExpression: '#class = :class',
        ExpressionAttributeNames: {
          '#class': 'class',
        },
        ExpressionAttributeValues: {
          ':class': 'Cephalopoda',
        },
        Limit: 5,
      })
    );

    if (cephalopodCheck.Items && cephalopodCheck.Items.length > 0) {
      console.log(`✅ Found ${cephalopodCheck.Items.length} cephalopod species in table (sample)`);
      cephalopodCheck.Items.forEach((item: any) => {
        console.log(`   - ${item.scientific_name}`);
      });
      console.log('');
    } else {
      console.log(`⚠️  No cephalopods found in table (checked for class=Cephalopoda)\n`);
    }

    const scanResult = await docClient.send(
      new ScanCommand({
        TableName: DYNAMODB_TABLE_SPECIES,
        FilterExpression: 'contains(scientific_name, :genus)',
        ExpressionAttributeValues: {
          ':genus': genus,
        },
        Limit: 50,
      })
    );

    if (scanResult.Items && scanResult.Items.length > 0) {
      console.log(`✅ Found ${scanResult.Items.length} species with genus "${genus}":\n`);
      
      // Check if exact match exists with different casing/spacing
      const exactMatch = scanResult.Items.find(
        (item: any) => item.scientific_name.toLowerCase() === scientificName.toLowerCase()
      );

      if (exactMatch) {
        console.log(`✅ Found exact match (case-insensitive):\n`);
        console.log(JSON.stringify(exactMatch, null, 2));
        return;
      }

      // Show similar matches
      const similarMatches = scanResult.Items.filter((item: any) =>
        item.scientific_name.toLowerCase().includes(scientificName.toLowerCase())
      );

      if (similarMatches.length > 0) {
        console.log(`📋 Similar matches found:\n`);
        similarMatches.forEach((item: any, index: number) => {
          console.log(`${index + 1}. ${item.scientific_name}${item.common_name ? ` (${item.common_name})` : ''}`);
        });
        console.log(`\n📊 Full data for first similar match:\n`);
        console.log(JSON.stringify(similarMatches[0], null, 2));
      } else {
        console.log(`📋 First 10 species with genus "${genus}":\n`);
        scanResult.Items.slice(0, 10).forEach((item: any, index: number) => {
          console.log(`${index + 1}. ${item.scientific_name}${item.common_name ? ` (${item.common_name})` : ''}`);
        });
      }
    } else {
      console.log(`❌ No species found with genus "${genus}"`);
      console.log(`   Table: ${DYNAMODB_TABLE_SPECIES}`);
      console.log(`   Region: ${AWS_REGION}`);
    }

  } catch (error: any) {
    console.error("❌ Error querying DynamoDB:", error);
    if (error instanceof Error) {
      console.error("   Message:", error.message);
    }
    if (error?.$metadata) {
      console.error("   HTTP Status:", error.$metadata.httpStatusCode);
      console.error("   Request ID:", error.$metadata.requestId);
    }
    if (error?.__type?.includes("ResourceNotFoundException")) {
      console.error("\n💡 Possible issues:");
      console.error("   1. Table doesn't exist: " + DYNAMODB_TABLE_SPECIES);
      console.error("   2. Wrong AWS region (current: " + AWS_REGION + ")");
      console.error("   3. AWS credentials not configured");
      console.error("\n   Try:");
      console.error("   - Check if table exists: aws dynamodb list-tables --region " + AWS_REGION);
      console.error("   - Set DYNAMODB_TABLE_SPECIES env var with correct table name");
      console.error("   - Set AWS_REGION env var if different from eu-central-1");
    }
  }
}

// Get scientific name from command line args
const scientificName = process.argv[2];

if (!scientificName) {
  console.error("❌ Please provide a scientific name as an argument");
  console.error("   Usage: tsx scripts/search-dynamodb-prod.ts \"Bathyteuthis abyssicola\"");
  process.exit(1);
}

searchSpecies(scientificName)
  .then(() => {
    console.log("\n✅ Search complete!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Script failed:", error);
    process.exit(1);
  });

