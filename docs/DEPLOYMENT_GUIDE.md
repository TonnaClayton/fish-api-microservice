# 🚀 Deployment Guide - Fish API Microservice

**Ready to deploy!** All functions are complete. Follow this guide to get your API live on AWS.

---

## ✅ **Pre-Deployment Checklist**

- ✅ All functions built (16/16)
- ✅ Types defined
- ✅ Utilities created
- ✅ serverless.yml configured
- ✅ Dependencies installed
- 🔧 AWS credentials configured

---

## 🔐 **Step 1: Configure AWS Credentials**

### **Check if already configured:**
```bash
aws sts get-caller-identity
```

If this works, skip to Step 2!

### **Configure AWS CLI:**
```bash
aws configure
```

Enter:
- **AWS Access Key ID**: Your key from AWS Console
- **AWS Secret Access Key**: Your secret
- **Default region**: `us-east-1` (recommended)
- **Default output format**: `json`

### **Where to get credentials:**
1. Go to AWS Console → IAM → Users → Your User
2. Security credentials → Create access key
3. Choose "CLI" use case
4. Copy Key ID and Secret

---

## 🚀 **Step 2: Deploy to AWS Dev**

```bash
cd /Users/sacha.cassar/Desktop/sideprojects/fish-api-microservice

# Deploy everything
npm run deploy:dev
```

This will:
- ✅ Create 4 DynamoDB tables
- ✅ Deploy 8 Lambda functions
- ✅ Create API Gateway
- ✅ Set up IAM roles
- ✅ Create S3 bucket for data
- ✅ Configure EventBridge schedule

**Duration**: ~2-3 minutes

---

## 📝 **Step 3: Note Your API URL**

After deployment, you'll see:

```
✔ Service deployed to stack fish-api-dev

endpoints:
  GET - https://abc123xyz.execute-api.us-east-1.amazonaws.com/dev/v1/health
  GET - https://abc123xyz.execute-api.us-east-1.amazonaws.com/dev/v1/species/{scientificName}
  ...

functions:
  health: fish-api-dev-health
  getSpecies: fish-api-dev-getSpecies
  ...
```

**Save this URL!** You'll need it to test.

---

## 🧪 **Step 4: Test Health Endpoint**

```bash
# Replace with your actual URL
API_URL="https://abc123xyz.execute-api.us-east-1.amazonaws.com/dev"

curl $API_URL/v1/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "Fish API",
  "version": "1.0.0",
  "timestamp": "2025-12-07T...",
  "stage": "dev",
  "region": "us-east-1"
}
```

✅ If you see this, your API is live!

---

## 📊 **Step 5: Test Metadata Endpoint**

```bash
curl $API_URL/v1/metadata
```

Expected response:
```json
{
  "success": true,
  "data": {
    "service": "Fish API",
    "version": "1.0.0",
    "data_source": "FishBase via Hugging Face",
    "supported_countries": 156,
    "supported_fao_areas": 29,
    "last_sync": {
      "status": "No sync performed yet"
    }
  }
}
```

---

## 🐟 **Step 6: Run Initial Data Sync**

Load sample fish data into DynamoDB:

```bash
# Invoke sync function
serverless invoke --function syncData --stage dev --log
```

You'll see:
```
🐟 Starting FishBase data sync...
📥 Step 1: Downloading data from Hugging Face...
✅ Downloaded 2 species
🔄 Step 2: Transforming data...
✅ Transformed 2 species
📤 Step 3: Loading into DynamoDB...
✅ Loaded species table
📤 Step 4: Building index tables...
✅ Built index tables
✅ Sync complete in 3s
```

**Duration**: ~3-5 seconds for sample data

---

## ✅ **Step 7: Test All Endpoints**

### **1. Get Species by Name**
```bash
curl "$API_URL/v1/species/Sparus%20aurata"
```

### **2. Search by Country**
```bash
curl "$API_URL/v1/species?country=MT"
```

### **3. Get Species by Country**
```bash
curl "$API_URL/v1/countries/MT/species"
```

### **4. Get Species by FAO Area**
```bash
curl "$API_URL/v1/fao-areas/37/species"
```

### **5. Validate Fish**
```bash
curl -X POST "$API_URL/v1/validate" \
  -H "Content-Type: application/json" \
  -d '{
    "scientific_name": "Sparus aurata",
    "country_code": "MT",
    "fao_area": 37
  }'
```

---

## 📊 **Step 8: Check DynamoDB Tables**

### **Via AWS Console:**
1. Go to AWS Console → DynamoDB → Tables
2. You should see 4 tables:
   - `fish-api-species-dev` (2 items)
   - `fish-api-by-country-dev` (16 items)
   - `fish-api-by-fao-dev` (6 items)
   - `fish-api-metadata-dev` (1 item)

### **Via AWS CLI:**
```bash
# List all items in species table
aws dynamodb scan \
  --table-name fish-api-species-dev \
  --max-items 10

# Count items
aws dynamodb scan \
  --table-name fish-api-species-dev \
  --select "COUNT"
```

---

## 🎉 **Success! Your API is Live**

If all the above worked, you now have:
- ✅ Working Fish API on AWS
- ✅ 2 sample fish species loaded
- ✅ All 7 endpoints functional
- ✅ DynamoDB tables populated
- ✅ CloudWatch logging enabled

---

## 📝 **What You Can Do Now**

### **Option A: Add More Fish Manually**

Add species via AWS Console (DynamoDB → fish-api-species-dev → Create item):

```json
{
  "scientific_name": "Dicentrarchus labrax",
  "common_name": "European seabass",
  "family": "Moronidae",
  "genus": "Dicentrarchus",
  "species": "labrax",
  "spec_code": 634,
  "water_type": "saltwater",
  "habitat": "demersal",
  "countries": ["MT", "ES", "FR", "IT", "GR"],
  "fao_areas": [27, 37],
  "is_dangerous": false,
  "is_toxic": false,
  "fishbase_url": "https://www.fishbase.se/summary/634",
  "last_updated": "2025-12-07T16:00:00Z",
  "data_quality": "verified"
}
```

Don't forget to add to country and FAO index tables!

### **Option B: Connect to Lishka Backend**

Update Lishka's .env:
```bash
FISH_API_URL=https://your-api-url.amazonaws.com/dev
```

Then create a client SDK to call your Fish API!

### **Option C: Implement Full Parquet Parsing**

See `src/functions/sync/README.md` for how to load all 35,000+ species.

---

## 💰 **Cost Monitoring**

### **Current costs (sample data):**
- DynamoDB: Free tier (< 25GB)
- Lambda: Free tier (< 1M requests)
- API Gateway: Free tier (< 1M requests)
- **Total: $0/month** 🎉

### **At scale (35K species):**
- DynamoDB: ~$2/month
- Lambda: ~$1/month
- API Gateway: Free tier
- **Total: ~$3/month**

### **Monitor costs:**
```bash
# AWS Console → Billing → Cost Explorer
# Or use AWS CLI
aws ce get-cost-and-usage \
  --time-period Start=2025-12-01,End=2025-12-08 \
  --granularity DAILY \
  --metrics BlendedCost
```

---

## 🔍 **Monitoring & Logs**

### **View Logs:**
```bash
# Health endpoint logs
serverless logs -f health --stage dev --tail

# Sync function logs
serverless logs -f syncData --stage dev --tail

# Or in AWS Console
# CloudWatch → Log groups → /aws/lambda/fish-api-dev-*
```

### **Check Errors:**
```bash
# AWS Console → CloudWatch → Logs Insights
# Query:
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

---

## 🔧 **Common Issues**

### **Issue**: `Unable to resolve credentials`
**Solution**: Run `aws configure` again

### **Issue**: `Rate exceeded`
**Solution**: Wait a few minutes, AWS has rate limits

### **Issue**: `Table already exists`
**Solution**: Remove old deployment: `npm run remove:dev`

### **Issue**: Function timeout
**Solution**: Increase timeout in serverless.yml

### **Issue**: API returns 502
**Solution**: Check CloudWatch logs for the function

---

## 📋 **Useful Commands**

### **View all deployed resources:**
```bash
serverless info --stage dev
```

### **Invoke function directly:**
```bash
serverless invoke -f getSpecies --stage dev \
  --path test/events/get-species.json
```

### **Update single function:**
```bash
serverless deploy function -f health --stage dev
```

### **Remove everything:**
```bash
npm run remove:dev
```

**Warning**: This deletes all data!

---

## 🎯 **Next Steps**

### **1. Test with Postman**
- Import the curl commands
- Create a collection
- Test all endpoints

### **2. Enable Weekly Sync** (Optional)
In serverless.yml, change:
```yaml
enabled: true  # Was false
```
Then redeploy: `npm run deploy:dev`

### **3. Deploy to Production**
```bash
npm run deploy:prod
```

### **4. Connect to Lishka**
Build client SDK and integrate!

---

## 📚 **Documentation**

- **API Endpoints**: See FUNCTIONS_COMPLETE.md
- **Sync Function**: See src/functions/sync/README.md
- **Serverless Docs**: https://www.serverless.com/framework/docs
- **AWS Lambda**: https://docs.aws.amazon.com/lambda/
- **DynamoDB**: https://docs.aws.amazon.com/dynamodb/

---

## ✅ **Deployment Checklist**

- [ ] AWS credentials configured
- [ ] `npm run deploy:dev` successful
- [ ] Health endpoint returns 200
- [ ] Metadata endpoint returns data
- [ ] Sync function ran successfully
- [ ] DynamoDB tables populated
- [ ] All API endpoints tested
- [ ] CloudWatch logs checked
- [ ] API URL saved for Lishka integration

---

**Status**: 🚀 **READY TO DEPLOY**  
**Command**: `npm run deploy:dev`  
**Duration**: ~2-3 minutes  
**Cost**: $0 (free tier)

Let's go! 🐟

