# Fish API Microservice

A serverless API providing fish species data from FishBase, deployed on AWS using Lambda + DynamoDB.

## 🐟 **Overview**

- **Data Source**: FishBase via Hugging Face (35,000+ species)
- **Tech Stack**: AWS Lambda, DynamoDB, API Gateway, Serverless Framework
- **Cost**: ~$3-5/month at low traffic
- **Performance**: < 100ms response time

## 🚀 **Quick Start**

```bash
# Install dependencies
npm install

# Test locally
npm run dev

# Deploy to dev
npm run deploy:dev

# Deploy to production
npm run deploy:prod
```

## 📡 **API Endpoints**

Base URL: `https://{api-id}.execute-api.us-east-1.amazonaws.com/dev`

### **Health Check**
```
GET /v1/health
```

### **Get Species**
```
GET /v1/species/{scientificName}
Example: /v1/species/Sparus%20aurata
```

### **Search Species**
```
GET /v1/species?country=MT&fao_area=37&water_type=saltwater
```

### **Validate Fish**
```
POST /v1/validate
Body: {
  "scientific_name": "Sparus aurata",
  "country_code": "MT",
  "fao_area": 37
}
```

### **Get by Country**
```
GET /v1/countries/{countryCode}/species
Example: /v1/countries/MT/species
```

### **Get by FAO Area**
```
GET /v1/fao-areas/{areaCode}/species
Example: /v1/fao-areas/37/species
```

### **Metadata**
```
GET /v1/metadata
```

## 🗄️ **DynamoDB Tables**

1. **fish-species** - Main species data (PK: scientific_name)
2. **fish-by-country** - Country index (PK: country_code, SK: scientific_name)
3. **fish-by-fao** - FAO area index (PK: fao_area, SK: scientific_name)
4. **sync-metadata** - Sync status (PK: sync_id)

## 🛠️ **Development**

```bash
# Install dependencies
npm install

# Run locally
npm run dev

# Run tests
npm test

# Lint
npm run lint

# Invoke sync function locally
npm run sync:local

# View logs
npm run logs -- getSpecies --stage dev --tail
```

## 📦 **Deployment**

### **First Time Setup**

1. Configure AWS credentials:
```bash
aws configure
```

2. Deploy infrastructure:
```bash
npm run deploy:dev
```

3. Run initial data sync:
```bash
serverless invoke --function syncData --stage dev
```

### **Subsequent Deployments**

```bash
# Deploy to dev
npm run deploy:dev

# Deploy to production
npm run deploy:prod
```

### **Remove Stack**

```bash
npm run remove:dev
```

## 📊 **Monitoring**

- **Logs**: CloudWatch Logs (`/aws/lambda/fish-api-{stage}-{function}`)
- **Metrics**: CloudWatch Metrics (invocations, errors, duration)
- **Alarms**: Configure in AWS Console

## 🔐 **Environment Variables**

Configured in `serverless.yml`:
- `STAGE` - deployment stage (dev/prod)
- `DYNAMODB_TABLE_SPECIES` - main table name
- `DYNAMODB_TABLE_COUNTRY` - country index table
- `DYNAMODB_TABLE_FAO` - FAO index table
- `DYNAMODB_TABLE_METADATA` - metadata table

## 💰 **Costs**

Estimated monthly costs:
- DynamoDB: ~$2
- Lambda: Free tier (300K requests)
- API Gateway: Free tier (1M requests)
- S3: < $1
- **Total: ~$3-5/month**

## 📚 **Resources**

- FishBase: https://www.fishbase.se/
- Hugging Face Dataset: https://huggingface.co/datasets/cboettig/fishbase
- Serverless Docs: https://www.serverless.com/framework/docs

## 📝 **License**

Data: FishBase (CC BY-NC 3.0)  
Code: MIT

