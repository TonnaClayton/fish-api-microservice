#!/usr/bin/env node

/**
 * Ensures the deployment bucket exists before Serverless Framework deployment.
 * This script checks if the bucket exists and creates it if it doesn't.
 * This is necessary because Serverless Framework checks for the bucket before
 * deploying the CloudFormation stack.
 */

const { S3Client, HeadBucketCommand, CreateBucketCommand, PutPublicAccessBlockCommand } = require('@aws-sdk/client-s3');
const { STSClient, GetCallerIdentityCommand } = require('@aws-sdk/client-sts');
const { fromIni } = require('@aws-sdk/credential-providers');

// Parse stage from command line arguments or environment
let stage = 'dev';
const args = process.argv.slice(2);

// Look for --stage argument
const stageIndex = args.findIndex(arg => arg === '--stage');
if (stageIndex !== -1 && args[stageIndex + 1]) {
  stage = args[stageIndex + 1];
} else {
  // Check if any arg starts with --stage=
  const stageArg = args.find(arg => arg.startsWith('--stage='));
  if (stageArg) {
    stage = stageArg.split('=')[1];
  } else {
    stage = process.env.STAGE || 'dev';
  }
}

const region = process.env.AWS_REGION || 'eu-central-1';

// Create AWS clients
const s3Client = new S3Client({ 
  region,
  credentials: process.env.AWS_PROFILE ? fromIni({ profile: process.env.AWS_PROFILE }) : undefined
});

const stsClient = new STSClient({ 
  region,
  credentials: process.env.AWS_PROFILE ? fromIni({ profile: process.env.AWS_PROFILE }) : undefined
});

async function getAccountId() {
  try {
    const command = new GetCallerIdentityCommand({});
    const response = await stsClient.send(command);
    return response.Account;
  } catch (error) {
    console.error('Error getting AWS account ID:', error.message);
    // Fallback to environment variable if available
    if (process.env.AWS_ACCOUNT_ID) {
      return process.env.AWS_ACCOUNT_ID;
    }
    throw new Error('Could not determine AWS account ID. Set AWS_ACCOUNT_ID environment variable or ensure AWS credentials are configured.');
  }
}

async function ensureBucketExists() {
  try {
    // Get AWS account ID dynamically
    const accountId = await getAccountId();
    
    // Match the bucket name pattern defined in serverless.yml
    // Format: fishapi-<stage>-deployment-bucket-<account-id>
    // Shortened to stay under S3's 63 character limit
    const bucketName = `fishapi-${stage}-deployment-bucket-${accountId}`;
    
    // Check if bucket exists
    try {
      await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }));
      console.log(`✓ Deployment bucket already exists: ${bucketName}`);
      return;
    } catch (error) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        // Bucket doesn't exist, create it
        console.log(`Creating deployment bucket: ${bucketName}...`);
        
        const createParams = {
          Bucket: bucketName,
          // For eu-central-1, we need to specify location constraint
          ...(region !== 'us-east-1' && { CreateBucketConfiguration: { LocationConstraint: region } })
        };
        
        await s3Client.send(new CreateBucketCommand(createParams));
        
        // Set public access block for security
        await s3Client.send(new PutPublicAccessBlockCommand({
          Bucket: bucketName,
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            BlockPublicPolicy: true,
            IgnorePublicAcls: true,
            RestrictPublicBuckets: true
          }
        }));
        
        console.log(`✓ Successfully created deployment bucket: ${bucketName}`);
      } else {
        // Some other error (permissions, etc.)
        throw error;
      }
    }
  } catch (error) {
    console.error(`✗ Error ensuring deployment bucket exists:`, error.message);
    process.exit(1);
  }
}

ensureBucketExists();

