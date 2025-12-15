#!/bin/bash
#
# Complete deployment and data sync script
#
# Usage: bash scripts/deploy-and-sync.sh [stage]
# Example: bash scripts/deploy-and-sync.sh dev
#

set -e

STAGE=${1:-dev}

echo "🚀 Fish API - Complete Deployment & Data Sync"
echo "=============================================="
echo ""
echo "Stage: $STAGE"
echo "Region: eu-central-1"
echo ""

# Step 1: Verify AWS credentials
echo "📋 Step 1: Verifying AWS credentials..."
if ! aws sts get-caller-identity >/dev/null 2>&1; then
    echo "❌ Error: AWS credentials not configured"
    echo "   Run: aws configure"
    exit 1
fi

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo "✅ AWS Account: $ACCOUNT_ID"
echo ""

# Step 2: Deploy infrastructure
echo "📋 Step 2: Deploying infrastructure..."
echo "   This will create DynamoDB tables, Lambda functions, API Gateway, and S3 bucket"
echo "   Duration: ~2-3 minutes"
echo ""

npm run deploy:${STAGE}

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ Deployment failed!"
    echo "   Check the error above. Common issues:"
    echo "   - Missing IAM permissions (see CLIENT_DEPLOYMENT.md)"
    echo "   - Network connectivity issues"
    exit 1
fi

echo ""
echo "✅ Infrastructure deployed successfully!"
echo ""

# Step 3: Check if data already exists
echo "📋 Step 3: Checking for existing data..."
if [ ! -d "data" ] || [ -z "$(ls -A data/*.json 2>/dev/null)" ]; then
    echo "   No data found. Downloading from Hugging Face..."
    echo "   Duration: ~10-15 minutes"
    echo ""
    
    # Check if Python dependencies are installed
    if ! python3 -c "import pandas, pyarrow, huggingface_hub" 2>/dev/null; then
        echo "⚠️  Python dependencies missing. Installing..."
        pip3 install pandas pyarrow huggingface-hub
    fi
    
    python3 scripts/download-fishbase-simple.py
    
    if [ $? -ne 0 ]; then
        echo ""
        echo "❌ Data download failed!"
        echo "   Check your internet connection and try again"
        exit 1
    fi
    
    echo ""
    echo "✅ Data downloaded successfully!"
else
    echo "   ✅ Data files already exist in data/ directory"
    echo "   Skipping download. To re-download, delete data/ directory first"
fi

echo ""

# Step 4: Upload to S3
echo "📋 Step 4: Uploading data to S3..."
echo "   Duration: ~2-3 minutes"
echo ""

bash scripts/upload-to-s3.sh ${STAGE}

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ S3 upload failed!"
    exit 1
fi

echo ""

# Step 5: Sync to DynamoDB
echo "📋 Step 5: Syncing data to DynamoDB..."
echo "   Duration: ~3-5 minutes"
echo ""

npm run sync:${STAGE}

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ DynamoDB sync failed!"
    echo "   Check CloudWatch logs: serverless logs --function syncData --stage ${STAGE} --tail"
    exit 1
fi

echo ""
echo "=============================================="
echo "🎉 Deployment Complete!"
echo "=============================================="
echo ""
echo "✅ Infrastructure: Deployed"
echo "✅ Data: Downloaded from Hugging Face"
echo "✅ S3: Data uploaded"
echo "✅ DynamoDB: Data synced"
echo ""
echo "📋 Next steps:"
echo "   1. Get your API URL from the deployment output above"
echo "   2. Test health endpoint: curl \$API_URL/v1/health"
echo "   3. Test metadata: curl \$API_URL/v1/metadata"
echo "   4. See CLIENT_DEPLOYMENT.md for more details"
echo ""





