# 🚀 Client Deployment Guide - Fish API Microservice

Complete guide for deploying the Fish API to your client's AWS account.

---

## ✅ Pre-Deployment Checklist

- [x] AWS credentials configured (default profile)
- [ ] Permissions verified
- [ ] Dependencies installed
- [ ] Ready to deploy

---

## 🔐 Step 1: Verify AWS Permissions

First, let's verify you have all necessary permissions:

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Make script executable
chmod +x scripts/verify-permissions.sh

# Run verification
bash scripts/verify-permissions.sh
```

**Expected output:**
```
✅ All permission checks passed!
You're ready to deploy!
```

**If permissions fail:**
- See `IAM_PERMISSIONS_REQUEST.md` for required permissions
- Contact AWS administrator to add permissions
- Re-run verification script

---

## 📦 Step 2: Install Dependencies

Ensure all dependencies are installed:

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Install Node.js dependencies
npm install

# Verify Serverless Framework is installed globally
serverless --version
# If not installed: npm install -g serverless
```

---

## 🚀 Step 3: Deploy Infrastructure

Deploy all AWS resources (DynamoDB tables, Lambda functions, API Gateway):

```bash
# Deploy to dev stage
npm run deploy:dev

# This will take 2-3 minutes and create:
# - 4 DynamoDB tables
# - 8 Lambda functions
# - API Gateway REST API
# - S3 bucket for data
# - IAM roles and policies
```

**Expected output:**
```
✔ Service deployed to stack fish-api-microservice-dev

endpoints:
  GET - https://abc123xyz.execute-api.eu-central-1.amazonaws.com/dev/v1/health
  GET - https://abc123xyz.execute-api.eu-central-1.amazonaws.com/dev/v1/species/{scientificName}
  ...

functions:
  health: fish-api-microservice-dev-health
  getSpecies: fish-api-microservice-dev-getSpecies
  ...
```

**⚠️ Save the API URL!** You'll need it for testing and integration.

---

## 🧪 Step 4: Test Deployment

Verify the API is working:

```bash
# Get your API URL from deployment output
API_URL="https://YOUR_API_ID.execute-api.eu-central-1.amazonaws.com/dev"

# Test health endpoint
curl $API_URL/v1/health

# Expected response:
# {
#   "status": "healthy",
#   "service": "Fish API",
#   "version": "1.0.0",
#   ...
# }
```

---

## 📊 Step 5: Sync Data from Hugging Face

Now we need to load fish data into DynamoDB. This is a 3-step process:

### Step 5.1: Download Data from Hugging Face (Local)

**Prerequisites:**
```bash
# Install Python dependencies
pip install pandas pyarrow requests
```

**Download and convert data:**
```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Download Parquet files and convert to JSON
python3 scripts/download-fishbase.py

# This will:
# - Download ~35MB of data from Hugging Face
# - Convert Parquet to JSON
# - Save to data/ directory
# - Duration: 10-15 minutes
```

**Expected output:**
```
🐟 FishBase Data Download & Conversion
==================================================

📥 Downloading fishbase.parquet...
✅ Downloaded (35.2 MB)

🔄 Converting to JSON...
✅ Converted to JSON

📊 Files created:
   - data/species.json (5.1 MB, 35,000 rows)
   - data/country.json (15.3 MB, 200,000 rows)
   - data/faoareas.json (3.2 MB, 50,000 rows)
   - data/comnames.json (10.1 MB, 150,000 rows)
   - data/ecology.json (2.1 MB, 35,000 rows)

✅ Download complete!
```

### Step 5.2: Upload to S3

Upload JSON files to S3 bucket:

```bash
# Upload to S3
bash scripts/upload-to-s3.sh dev

# This will:
# - Create S3 bucket if needed
# - Upload all JSON files
# - Duration: 2-3 minutes
```

**Expected output:**
```
📤 Uploading FishBase data to S3
=================================

Bucket: s3://fish-api-microservice-data-dev
Region: eu-central-1

📦 Creating bucket...
✅ Bucket created

📤 Uploading files...
   Uploading species.json...
   ✅ Uploaded species.json (5.1 MB)
   Uploading country.json...
   ✅ Uploaded country.json (15.3 MB)
   ...

✅ Upload complete!
```

### Step 5.3: Sync to DynamoDB

Run Lambda function to load data into DynamoDB:

```bash
# Invoke sync function
npm run sync:dev

# Or directly:
serverless invoke --function syncData --stage dev --log

# This will:
# - Read JSON files from S3
# - Transform and merge data
# - Load into DynamoDB tables
# - Duration: 3-5 minutes
```

**Expected output:**
```
🐟 Starting FishBase data sync from S3...
   Bucket: fish-api-microservice-data-dev
   Region: eu-central-1

📥 Step 1: Reading JSON files from S3...
✅ Downloaded:
   - 35,000 species
   - 200,000 country records
   - 50,000 FAO records
   - 150,000 common names
   - 35,000 ecology records

🔄 Step 2: Building lookup maps...
✅ Maps built

🔄 Step 3: Transforming and merging data...
✅ Transformed 35,000 species

📤 Step 4: Loading into DynamoDB...
   Progress: 1,000/35,000 species (2%)
   Progress: 2,000/35,000 species (5%)
   ...
   ✅ Loaded species table

📤 Step 5: Building index tables...
   ✅ Built country index
   ✅ Built FAO index

🎉 Sync complete!
   Duration: 245s (4m 5s)
   Species loaded: 35,000
```

---

## ✅ Step 6: Verify Data Loaded

Check that data was loaded successfully:

```bash
# Check metadata endpoint
curl $API_URL/v1/metadata

# Expected response:
# {
#   "success": true,
#   "data": {
#     "total_species": 35000,
#     "last_sync_time": "2025-12-10T...",
#     ...
#   }
# }

# Test a specific species
curl "$API_URL/v1/species/Sparus%20aurata"

# Test country endpoint
curl "$API_URL/v1/countries/MT/species"
```

**Via AWS Console:**
1. Go to DynamoDB → Tables
2. Check `fish-api-microservice-species-dev` (should have ~35K items)
3. Check `fish-api-microservice-by-country-dev` (should have ~200K items)
4. Check `fish-api-microservice-by-fao-dev` (should have ~50K items)

---

## 📋 Quick Reference Commands

### Deployment
```bash
npm run deploy:dev          # Deploy to dev
npm run deploy:prod         # Deploy to prod
npm run remove:dev          # Remove dev stack
```

### Data Sync
```bash
python3 scripts/download-fishbase.py    # Step 1: Download
bash scripts/upload-to-s3.sh dev        # Step 2: Upload
npm run sync:dev                        # Step 3: Sync
npm run data:full-sync                  # All 3 steps
```

### Monitoring
```bash
# View logs
serverless logs -f health --stage dev --tail
serverless logs -f syncData --stage dev --tail

# Check function status
serverless info --stage dev
```

---

## 🔄 Re-Syncing Data

If you need to re-sync data (e.g., Hugging Face dataset updated):

```bash
# Full re-sync workflow
python3 scripts/download-fishbase.py
bash scripts/upload-to-s3.sh dev
npm run sync:dev
```

**Note:** The sync function will overwrite existing data (no duplicates).

---

## 💰 Cost Estimate

| Resource | One-Time | Monthly |
|----------|----------|---------|
| DynamoDB (35K species) | $0.59 (writes) | $0.10 (storage) |
| Lambda (sync + API) | $0.01 | $0.50 |
| S3 (35 MB) | - | $0.008 |
| API Gateway | - | Free tier |
| **Total** | **$0.60** | **~$0.61/month** |

---

## 🎯 Next Steps

After successful deployment:

1. **Save API URL** for integration
2. **Test all endpoints** (see DEPLOYMENT_GUIDE.md)
3. **Integrate with Lishka backend** (update FISH_API_URL env var)
4. **Set up monitoring** (CloudWatch alarms)
5. **Deploy to production** when ready

---

## 🆘 Troubleshooting

### Permission Errors
```bash
# Re-run permission check
bash scripts/verify-permissions.sh

# Check AWS identity
aws sts get-caller-identity
```

### Deployment Fails
```bash
# Check CloudFormation stack status
aws cloudformation describe-stacks \
  --stack-name fish-api-microservice-dev \
  --region eu-central-1

# View stack events
aws cloudformation describe-stack-events \
  --stack-name fish-api-microservice-dev \
  --region eu-central-1
```

### Sync Function Fails
```bash
# Check Lambda logs
serverless logs -f syncData --stage dev --tail

# Check S3 bucket
aws s3 ls s3://fish-api-microservice-data-dev/data/ --region eu-central-1

# Verify DynamoDB tables exist
aws dynamodb list-tables --region eu-central-1
```

### Data Download Fails
```bash
# Check Python dependencies
pip install pandas pyarrow requests

# Check internet connection
curl https://huggingface.co/datasets/cboettig/fishbase
```

---

## 📚 Additional Resources

- **Full Deployment Guide**: `DEPLOYMENT_GUIDE.md`
- **API Documentation**: `FUNCTIONS_COMPLETE.md`
- **IAM Permissions**: `IAM_PERMISSIONS_REQUEST.md`
- **Data Sync Details**: `DATA_SYNC_SOLUTION.md`

---

## ✅ Deployment Checklist

- [ ] AWS credentials configured
- [ ] Permissions verified
- [ ] Dependencies installed
- [ ] Infrastructure deployed
- [ ] Health endpoint tested
- [ ] Data downloaded from Hugging Face
- [ ] Data uploaded to S3
- [ ] Data synced to DynamoDB
- [ ] All endpoints tested
- [ ] API URL saved
- [ ] Monitoring set up

---

**Status**: 🚀 **READY TO DEPLOY**  
**Estimated Time**: ~25 minutes total  
**Cost**: ~$0.60 one-time + $0.61/month

Let's deploy! 🐟

