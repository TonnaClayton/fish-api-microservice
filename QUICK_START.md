# 🚀 Quick Start - Deploy Fish API

## ✅ Status: Ready to Deploy!

All AWS permissions verified ✅

---

## Step-by-Step Deployment

### 1️⃣ Deploy Infrastructure (2-3 minutes)

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice
npm run deploy:dev
```

**What this does:**
- Creates 4 DynamoDB tables
- Deploys 8 Lambda functions
- Creates API Gateway REST API
- Sets up S3 bucket
- Configures IAM roles

**Save the API URL** from the output!

---

### 2️⃣ Test Health Endpoint

```bash
# Replace with your actual API URL from deployment
API_URL="https://YOUR_API_ID.execute-api.eu-central-1.amazonaws.com/dev"

curl $API_URL/v1/health
```

Expected: `{"status":"healthy",...}`

---

### 3️⃣ Sync Data from Hugging Face

#### Step 3a: Download Data (10-15 min)

```bash
# Install Python dependencies (if not already installed)
pip install pandas pyarrow requests

# Download and convert Parquet to JSON
python3 scripts/download-fishbase.py
```

**Output:** Creates `data/` directory with 5 JSON files (~35 MB)

#### Step 3b: Upload to S3 (2-3 min)

```bash
bash scripts/upload-to-s3.sh dev
```

**Output:** Uploads JSON files to S3 bucket

#### Step 3c: Sync to DynamoDB (3-5 min)

```bash
npm run sync:dev
```

**Output:** Loads ~35K species into DynamoDB

---

### 4️⃣ Verify Data Loaded

```bash
# Check metadata
curl $API_URL/v1/metadata

# Test a species
curl "$API_URL/v1/species/Sparus%20aurata"

# Test country endpoint
curl "$API_URL/v1/countries/MT/species"
```

---

## 📋 All-in-One Commands

### Full Deployment + Data Sync

```bash
# 1. Deploy
npm run deploy:dev

# 2. Download data
python3 scripts/download-fishbase.py

# 3. Upload to S3
bash scripts/upload-to-s3.sh dev

# 4. Sync to DynamoDB
npm run sync:dev
```

### Or use the combined script:

```bash
npm run data:full-sync  # After deployment
```

---

## 🆘 Troubleshooting

### Permission Issues
```bash
bash scripts/verify-permissions.sh
```

### Deployment Fails
```bash
# Check CloudFormation stack
aws cloudformation describe-stacks \
  --stack-name fish-api-microservice-dev \
  --region eu-central-1
```

### Sync Fails
```bash
# Check Lambda logs
serverless logs -f syncData --stage dev --tail

# Verify S3 files exist
aws s3 ls s3://fish-api-microservice-data-dev/data/ --region eu-central-1
```

---

## 📚 Full Documentation

- **Complete Guide**: `CLIENT_DEPLOYMENT_GUIDE.md`
- **API Docs**: `FUNCTIONS_COMPLETE.md`
- **Permissions**: `IAM_PERMISSIONS_REQUEST.md`

---

## ✅ Checklist

- [x] AWS credentials configured
- [x] Permissions verified
- [ ] Infrastructure deployed
- [ ] Health endpoint tested
- [ ] Data downloaded
- [ ] Data uploaded to S3
- [ ] Data synced to DynamoDB
- [ ] Endpoints tested

---

**Ready? Let's deploy!** 🐟



