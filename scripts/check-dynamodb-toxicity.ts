/**
 * Script to check toxicity data in DynamoDB for a specific fish species
 * 
 * Usage:
 *   tsx scripts/check-dynamodb-toxicity.ts "Acanthurus xanthopterus"
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";
import * as dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, "../.env") });

const AWS_REGION = process.env.AWS_REGION || "eu-central-1";
const DYNAMODB_TABLE_SPECIES = process.env.DYNAMODB_TABLE_SPECIES || "fish-api-microservice-species-dev";

const dynamoDb = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoDb);

async function checkToxicityData(scientificName: string) {
  console.log(`🔍 Checking toxicity data for: ${scientificName}\n`);
  console.log(`📋 Configuration:`);
  console.log(`   Region: ${AWS_REGION}`);
  console.log(`   Table: ${DYNAMODB_TABLE_SPECIES}\n`);

  try {
    // Get the species from DynamoDB
    const { Item: species } = await docClient.send(
      new GetCommand({
        TableName: DYNAMODB_TABLE_SPECIES,
        Key: {
          scientific_name: scientificName,
        },
      })
    );

    if (!species) {
      console.log(`❌ Species "${scientificName}" not found in DynamoDB`);
      console.log(`   Table: ${DYNAMODB_TABLE_SPECIES}`);
      console.log(`   Region: ${AWS_REGION}`);
      return;
    }

    console.log(`✅ Found species in DynamoDB\n`);
    console.log("📊 Species Data:");
    console.log(`   Scientific Name: ${species.scientific_name}`);
    console.log(`   Common Name: ${species.common_name || "N/A"}`);
    console.log(`   Family: ${species.family || "N/A"}`);
    console.log(`   Spec Code: ${species.spec_code || "N/A"}`);
    console.log(`   Water Type: ${species.water_type || "N/A"}\n`);

    // Check toxicity fields
    console.log("☠️  Toxicity Information:");
    const hasIsToxic = "is_toxic" in species;
    const hasIsDangerous = "is_dangerous" in species;
    
    if (hasIsToxic) {
      console.log(`   ✅ is_toxic: ${species.is_toxic}`);
    } else {
      console.log(`   ❌ is_toxic: MISSING (field not present)`);
    }

    if (hasIsDangerous) {
      console.log(`   ✅ is_dangerous: ${species.is_dangerous}`);
    } else {
      console.log(`   ❌ is_dangerous: MISSING (field not present)`);
    }

    // Check if there's a Dangerous field (raw FishBase data)
    if ("Dangerous" in species) {
      console.log(`   📝 Dangerous (raw): ${species.Dangerous}`);
    }

    // Show all fields to help debug
    console.log("\n📋 All Fields in Record:");
    const fieldNames = Object.keys(species).sort();
    fieldNames.forEach((field) => {
      const value = species[field];
      const type = Array.isArray(value) ? "array" : typeof value;
      const displayValue = 
        typeof value === "object" && value !== null
          ? JSON.stringify(value).substring(0, 100) + (JSON.stringify(value).length > 100 ? "..." : "")
          : String(value);
      console.log(`   - ${field}: ${displayValue} (${type})`);
    });

    // Analysis
    console.log("\n💡 Analysis:");
    if (!hasIsToxic && !hasIsDangerous) {
      console.log("   ⚠️  This record is missing both toxicity fields");
      console.log("   → Possible reasons:");
      console.log("     1. Record was synced before toxicity fields were added");
      console.log("     2. FishBase doesn't have 'Dangerous' data for this species");
      console.log("     3. Record needs to be re-synced");
      console.log("\n   💡 Recommendation:");
      console.log("     → Re-run the sync process to update this record");
      console.log("     → Or manually check FishBase for this species");
    } else if (species.is_toxic || species.is_dangerous) {
      console.log("   ✅ This species IS marked as toxic/dangerous");
    } else {
      console.log("   ℹ️  This species is NOT marked as toxic/dangerous");
    }

    // Check FishBase URL
    if (species.fishbase_url) {
      console.log(`\n🔗 FishBase URL: ${species.fishbase_url}`);
      console.log("   → Check this URL to verify toxicity information");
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
  console.error("   Usage: tsx scripts/check-dynamodb-toxicity.ts \"Acanthurus xanthopterus\"");
  process.exit(1);
}

checkToxicityData(scientificName)
  .then(() => {
    console.log("\n✅ Check complete!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Script failed:", error);
    process.exit(1);
  });
