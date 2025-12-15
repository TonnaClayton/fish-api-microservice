# 🚀 Client AWS Deployment Guide

This guide helps you deploy the Fish API to your client's AWS account and sync data from Hugging Face.

---

## ⚠️ **Prerequisites: IAM Permissions**

The IAM user needs the following permissions to deploy with Serverless Framework. Ask your client's AWS administrator to add this policy:

### **Required IAM Policy**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "s3:*",
        "lambda:*",
        "apigateway:*",
        "dynamodb:*",
        "iam:*",
        "logs:*",
        "events:*",
        "sts:GetCallerIdentity"
      ],
      "Resource": "*"
    }
  ]
}
```

**Or use AWS managed policies:**
- `AdministratorAccess` (full access - recommended for deployment)
- Or create a custom policy with the above permissions

### **Verify Permissions**

```bash
aws sts get-caller-identity
```

This should return your client's account ID.

---

## 📋 **Deployment Steps**

### **Step 1: Verify AWS Credentials**

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Check AWS credentials
aws sts get-caller-identity
```

Expected output:
```json
{
    "UserId": "...",
    "Account": "236897075510",
    "Arn": "arn:aws:iam::236897075510:user/..."
}
```

---

### **Step 2: Install Dependencies**

```bash
npm install
```

---

### **Step 3: Deploy Infrastructure**

```bash
# Deploy to dev stage
npm run deploy:dev

# Or deploy to production
npm run deploy:prod
```

This will create:
- ✅ 4 DynamoDB tables
- ✅ 8 Lambda functions
- ✅ API Gateway endpoints
- ✅ S3 bucket for data
- ✅ IAM roles and permissions

**Duration**: ~2-3 minutes

---

### **Step 4: Download Data from Hugging Face**

```bash
# Install Python dependencies if needed
pip3 install pandas pyarrow huggingface-hub

# Download and convert Parquet to JSON
python3 scripts/download-fishbase-simple.py
```

This will:
- Download 5 Parquet files from Hugging Face
- Convert to JSON format
- Save to `data/` directory (~35 MB total)

**Duration**: ~10-15 minutes

**Output files:**
- `data/species.json` (~5 MB, 35K rows)
- `data/country.json` (~15 MB, 200K rows)
- `data/faoareas.json` (~3 MB, 50K rows)
- `data/comnames.json` (~10 MB, 150K rows)
- `data/ecology.json` (~2 MB, 35K rows)

---

### **Step 5: Upload Data to S3**

```bash
# Upload to dev stage
bash scripts/upload-to-s3.sh dev

# Or upload to production
bash scripts/upload-to-s3.sh prod
```

This will:
- Create S3 bucket if it doesn't exist
- Upload all JSON files to `s3://fish-api-microservice-data-{stage}/data/`

**Duration**: ~2-3 minutes

---

### **Step 6: Sync Data to DynamoDB**

```bash
# Sync to dev stage
npm run sync:dev

# Or sync to production
npm run sync:prod
```

This will:
- Read JSON files from S3
- Transform and join data
- Load into DynamoDB tables:
  - `fish-api-microservice-species-{stage}`: ~35K species
  - `fish-api-microservice-by-country-{stage}`: ~200K entries
  - `fish-api-microservice-by-fao-{stage}`: ~50K entries
  - `fish-api-microservice-metadata-{stage}`: 1 entry

**Duration**: ~3-5 minutes

---

## 🎯 **Quick Deployment (All Steps)**

```bash
# 1. Deploy infrastructure
npm run deploy:dev

# 2. Download data from Hugging Face
python3 scripts/download-fishbase-simple.py

# 3. Upload to S3
bash scripts/upload-to-s3.sh dev

# 4. Sync to DynamoDB
npm run sync:dev
```

---

## ✅ **Verify Deployment**

### **1. Check API Health**

After deployment, note your API URL from the output, then:

```bash
API_URL="https://YOUR_API_ID.execute-api.eu-central-1.amazonaws.com/dev"

curl $API_URL/v1/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "Fish API",
  "version": "1.0.0",
  "timestamp": "...",
  "stage": "dev",
  "region": "eu-central-1"
}
```

### **2. Check Metadata**

```bash
curl $API_URL/v1/metadata
```

### **3. Test Species Endpoint**

```bash
curl "$API_URL/v1/species/Thunnus%20thynnus"
```

---

## 📊 **Check Resources**

### **DynamoDB Tables**

```bash
aws dynamodb list-tables --region eu-central-1
```

Should show:
- `fish-api-microservice-species-dev`
- `fish-api-microservice-by-country-dev`
- `fish-api-microservice-by-fao-dev`
- `fish-api-microservice-metadata-dev`

### **Lambda Functions**

```bash
aws lambda list-functions --region eu-central-1 --query 'Functions[?starts_with(FunctionName, `fish-api-microservice-dev`)].FunctionName'
```

### **S3 Bucket**

```bash
aws s3 ls s3://fish-api-microservice-data-dev/data/
```

Should show 5 JSON files.

---

## 🔧 **Troubleshooting**

### **Issue: CloudFormation Permission Denied**

**Solution**: Add CloudFormation permissions to IAM user (see Prerequisites above)

### **Issue: S3 Bucket Already Exists**

**Solution**: This is fine - the script will use the existing bucket

### **Issue: Lambda Timeout During Sync**

**Solution**: The sync function has a 15-minute timeout. If it times out, check CloudWatch logs:
```bash
serverless logs --function syncData --stage dev --tail
```

### **Issue: Data Download Fails**

**Solution**: 
```bash
# Install dependencies
pip3 install pandas pyarrow huggingface-hub

# Check internet connection
ping huggingface.co
```

---

## 💰 **Cost Estimate**

| Item | One-Time | Monthly |
|------|----------|---------|
| DynamoDB storage (35K species) | - | ~$2 |
| Lambda (API requests) | - | Free tier |
| API Gateway | - | Free tier |
| S3 storage (35 MB) | - | $0.008 |
| **Total** | **$0** | **~$2/month** |

---

## 📝 **Next Steps**

After successful deployment:

1. **Save API URL** for integration
2. **Test all endpoints** (see README.md)
3. **Set up monitoring** (CloudWatch alarms)
4. **Configure API keys** (if needed for production)
5. **Deploy to production** when ready: `npm run deploy:prod`

---

## 📚 **Additional Resources**

- **API Documentation**: See `README.md`
- **Deployment Guide**: See `DEPLOYMENT_GUIDE.md`
- **Data Sync Details**: See `DATA_SYNC_SOLUTION.md`
- **Scripts Documentation**: See `scripts/README.md`

---

**Ready to deploy!** 🐟



