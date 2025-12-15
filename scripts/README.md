# 🐟 FishBase Data Sync Scripts

Complete workflow for downloading FishBase data from Hugging Face and loading into AWS.

---

## 📋 Prerequisites

### 1. Python Requirements
```bash
pip install pandas pyarrow requests
```

### 2. AWS CLI
```bash
brew install awscli  # macOS
aws configure        # Set credentials
```

### 3. Serverless Framework
```bash
npm install -g serverless
```

---

## 🚀 Complete Workflow

### **Step 1: Download & Convert (10-15 minutes)**

Download Parquet files from Hugging Face and convert to JSON:

```bash
cd fish-api-microservice
python3 scripts/download-fishbase.py
```

**What it does:**
- Downloads 5 Parquet files from Hugging Face
- Converts to JSON format
- Saves to `data/` directory

**Output:**
```
data/
├── species.json     (~5 MB, 35K rows)
├── country.json     (~15 MB, 200K rows)
├── faoareas.json    (~3 MB, 50K rows)
├── comnames.json    (~10 MB, 150K rows)
└── ecology.json     (~2 MB, 35K rows)
```

**Cost:** $0 (runs on your Mac)

---

### **Step 2: Upload to S3 (2-3 minutes)**

Upload JSON files to S3:

```bash
bash scripts/upload-to-s3.sh
```

**What it does:**
- Creates S3 bucket `fish-api-data-dev` (if needed)
- Uploads all JSON files to `s3://fish-api-data-dev/data/`

**Cost:** ~$0.008/month storage

---

### **Step 3: Sync to DynamoDB (3-5 minutes)**

Run Lambda function to load data into DynamoDB:

```bash
cd fish-api-microservice
serverless invoke --function syncData --stage dev --log
```

**What it does:**
- Reads JSON from S3
- Joins species, country, FAO, comnames, ecology data
- Transforms to our schema
- Batch loads into 3 DynamoDB tables

**Cost:** ~$0.01 per run + $0.59 one-time write

---

## 📊 Expected Results

After sync completes:

```
✅ DynamoDB Tables:
   - fish-api-microservice-species-dev: 35K species
   - fish-api-microservice-by-country-dev: 200K entries
   - fish-api-microservice-by-fao-dev: 50K entries
   - fish-api-microservice-metadata-dev: 1 entry

✅ S3 Bucket:
   - fish-api-data-dev: 35 MB (5 JSON files)

✅ API Ready:
   - GET /v1/species/{scientificName}
   - GET /v1/countries/{code}/species
   - GET /v1/fao-areas/{code}/species
   - POST /v1/validate
```

---

## 🔧 Troubleshooting

### Python Script Fails

```bash
# Install dependencies
pip install pandas pyarrow requests

# Check Python version (need 3.8+)
python3 --version
```

### S3 Upload Fails

```bash
# Check AWS credentials
aws sts get-caller-identity

# Reconfigure if needed
aws configure

# Check region
aws configure get region  # Should be: eu-central-1
```

### Lambda Sync Fails

```bash
# Check Lambda logs
serverless logs --function syncData --stage dev --tail

# Check DynamoDB tables exist
aws dynamodb list-tables --region eu-central-1

# Manually deploy if needed
serverless deploy --stage dev
```

---

## 💰 Total Cost Breakdown

| Item | One-Time | Monthly |
|------|----------|---------|
| Local processing (Mac) | $0 | - |
| S3 storage (35 MB) | - | $0.008 |
| Lambda sync (1 run) | $0.01 | - |
| DynamoDB writes (285K) | $0.59 | - |
| DynamoDB storage | - | $0.10 |
| **Total** | **$0.60** | **$0.11/month** |

---

## 📝 Data Freshness

FishBase data on Hugging Face is **static** (last updated 2024).

**No automatic syncing needed!** Only re-run if:
- Hugging Face dataset updates (rare)
- You want to add more fields
- Testing schema changes

---

## 🔄 Re-Running Sync

Safe to re-run anytime:

```bash
# Full workflow
python3 scripts/download-fishbase.py
bash scripts/upload-to-s3.sh
serverless invoke --function syncData --stage dev --log
```

**Note:** Sync function **overwrites** existing data (no duplicates).

---

## 📚 File Descriptions

| File | Purpose |
|------|---------|
| `scripts/download-fishbase.py` | Download & convert Parquet to JSON |
| `scripts/upload-to-s3.sh` | Upload JSON files to S3 |
| `src/functions/sync/sync.ts` | Lambda function to load into DynamoDB |

---

## ✅ Success Checklist

- [ ] Python script completed (~15 min)
- [ ] `data/` directory has 5 JSON files
- [ ] S3 bucket created and files uploaded
- [ ] Lambda sync completed successfully
- [ ] DynamoDB has 35K species
- [ ] API health check passes: `curl https://YOUR_API/v1/health`

---

## 🎯 Next Steps

After data is loaded:

1. **Test API endpoints:**
   ```bash
   curl https://YOUR_API/v1/metadata
   curl https://YOUR_API/v1/countries/MT/species
   curl https://YOUR_API/v1/species/Thunnus%20thynnus
   ```

2. **Integrate with Lishka backend**
3. **Add API key authentication (optional)**
4. **Setup monitoring (CloudWatch)**
5. **Deploy to production**

---

## 💡 Why This Approach?

✅ **Fast:** Local processing > Lambda processing  
✅ **Cheap:** No Lambda compute for Parquet parsing  
✅ **Reliable:** No network timeouts during conversion  
✅ **Debuggable:** Easy to inspect JSON files  
✅ **Flexible:** Can modify transformation logic easily

---

**Questions?** Check the main README or deployment guide.

