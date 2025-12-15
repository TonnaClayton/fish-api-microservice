#!/bin/bash
#
# Upload FishBase JSON data to S3
#
# Usage: bash scripts/upload-to-s3.sh [stage]
# Example: bash scripts/upload-to-s3.sh dev
#

set -e

# Get stage from argument or default to 'dev'
STAGE=${1:-dev}
BUCKET="fish-api-microservice-data-${STAGE}"
REGION="eu-central-1"
DATA_DIR="data"

echo "📤 Uploading FishBase data to S3"
echo "================================="
echo ""
echo "Bucket: s3://$BUCKET"
echo "Region: $REGION"
echo ""

# Check if data directory exists
if [ ! -d "$DATA_DIR" ]; then
    echo "❌ Error: $DATA_DIR directory not found"
    echo "   Run: python3 scripts/download-fishbase.py first"
    exit 1
fi

# Check if AWS CLI is configured
if ! aws sts get-caller-identity >/dev/null 2>&1; then
    echo "❌ Error: AWS credentials not configured"
    echo "   Run: aws configure"
    exit 1
fi

# Create bucket if it doesn't exist
echo "🔍 Checking if bucket exists..."
if ! aws s3api head-bucket --bucket "$BUCKET" --region "$REGION" 2>/dev/null; then
    echo "📦 Creating bucket: $BUCKET"
    aws s3api create-bucket \
        --bucket "$BUCKET" \
        --region "$REGION" \
        --create-bucket-configuration LocationConstraint="$REGION"
    echo "✅ Bucket created"
else
    echo "✅ Bucket already exists"
fi

echo ""
echo "📤 Uploading files..."
echo ""

# Upload each file
FILES=(species country faoareas comnames ecology)
UPLOADED=0

for file in "${FILES[@]}"; do
    JSON_FILE="$DATA_DIR/$file.json"
    
    if [ -f "$JSON_FILE" ]; then
        echo "   Uploading $file.json..."
        
        aws s3 cp "$JSON_FILE" "s3://$BUCKET/data/$file.json" \
            --region "$REGION" \
            --content-type "application/json"
        
        # Get file size
        SIZE=$(du -h "$JSON_FILE" | cut -f1)
        echo "   ✅ Uploaded $file.json ($SIZE)"
        
        UPLOADED=$((UPLOADED + 1))
    else
        echo "   ⚠️  Skipping $file.json (not found)"
    fi
done

echo ""
echo "================================="
echo "✅ Upload complete!"
echo "   Uploaded: $UPLOADED files"
echo "   Bucket: s3://$BUCKET/data/"
echo "   Stage: $STAGE"
echo ""
echo "📋 Next step:"
echo "   serverless invoke --function syncData --stage $STAGE --log"
echo ""

