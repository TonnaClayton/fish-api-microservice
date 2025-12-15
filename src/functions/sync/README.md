# Sync Function - Implementation Guide

## 🎯 Overview

The sync function downloads FishBase data from Hugging Face and loads it into DynamoDB.

**Current Status**: MVP implementation with sample data  
**TODO**: Full Parquet file parsing

---

## 📋 How It Works

### **Current Implementation (MVP)**

```
1. Uses hardcoded sample data (2 fish species)
2. Transforms to our schema
3. Loads into 3 DynamoDB tables:
   - fish-species (main data)
   - fish-by-country (country index)
   - fish-by-fao (FAO area index)
4. Updates sync metadata
```

### **Production Implementation (TODO)**

```
1. Download Parquet files from Hugging Face
2. Parse Parquet files (species, countries, FAO areas)
3. Transform and merge data
4. Batch load 35,000+ species
5. Build indexes
6. Update metadata
```

---

## 🚀 **Testing the Sync Function**

### **Local Invocation**

```bash
cd fish-api-microservice

# Invoke locally (no AWS)
serverless invoke local --function syncData

# Or use npm script
npm run sync:local
```

### **AWS Invocation**

```bash
# After deploying
serverless invoke --function syncData --stage dev --log

# Or via AWS CLI
aws lambda invoke \
  --function-name fish-api-dev-syncData \
  --log-type Tail \
  output.json
```

---

## 📦 **What Gets Loaded (Current MVP)**

### **Sample Data**:
1. **Sparus aurata** (Gilthead seabream)
   - Countries: MT, ES, IT, GR, TR, FR, HR, CY
   - FAO: 37 (Mediterranean)

2. **Thunnus thynnus** (Atlantic bluefin tuna)
   - Countries: ES, FR, IT, GR, TR, US, CA, MX, NO
   - FAO: 21, 27, 31, 34, 37 (Multiple Atlantic areas)

This is enough to test all API endpoints!

---

## 🔧 **Implementing Full Parquet Parsing**

### **Option 1: Use parquetjs (Node.js)**

Install:
```bash
npm install parquetjs
```

Code:
```typescript
import * as parquet from 'parquetjs';

async function downloadFishBaseData(): Promise<RawFishData[]> {
  // Download Parquet file
  const response = await fetch(PARQUET_FILE);
  const buffer = await response.arrayBuffer();
  
  // Save to temp file
  const tempPath = '/tmp/fishbase.parquet';
  await fs.promises.writeFile(tempPath, Buffer.from(buffer));
  
  // Read Parquet
  const reader = await parquet.ParquetReader.openFile(tempPath);
  const cursor = reader.getCursor();
  
  const data: RawFishData[] = [];
  let record = null;
  
  while (record = await cursor.next()) {
    data.push(record as RawFishData);
  }
  
  await reader.close();
  
  return data;
}
```

### **Option 2: Use AWS Glue + Athena**

1. Upload Parquet to S3
2. Create Glue catalog
3. Query with Athena
4. Export as JSON
5. Load into DynamoDB

### **Option 3: Pre-process Data**

1. Download Parquet files manually
2. Convert to JSON using Python:
   ```python
   import pandas as pd
   df = pd.read_parquet('species.parquet')
   df.to_json('species.json', orient='records')
   ```
3. Upload JSON to S3
4. Lambda reads from S3

---

## 📊 **Full Data Schema**

### **Files Needed from Hugging Face:**

1. **species.parquet** - Main species data (~35K rows)
2. **country.parquet** - Country distribution (~200K rows)
3. **faoareas.parquet** - FAO area distribution (~50K rows)

### **Join Strategy:**

```typescript
// 1. Load species
const species = await parseSpeciesParquet();

// 2. Load country distribution
const countryDist = await parseCountryParquet();

// 3. Load FAO distribution
const faoDist = await parseFAOParquet();

// 4. Merge by SpecCode
for (const fish of species) {
  fish.countries = countryDist
    .filter(d => d.SpecCode === fish.SpecCode)
    .map(d => d.C_Code);
    
  fish.fao_areas = faoDist
    .filter(d => d.SpecCode === fish.SpecCode)
    .map(d => d.AreaCode);
}
```

---

## 🧪 **Testing After Sync**

### **1. Check Data Loaded**

```bash
# AWS Console > DynamoDB > Tables > fish-api-species-dev > Items
# Should see 2 species

# Or via AWS CLI
aws dynamodb scan \
  --table-name fish-api-species-dev \
  --limit 10
```

### **2. Test API Endpoints**

```bash
# Deploy if not already
npm run deploy:dev

# Get species
curl https://your-api.amazonaws.com/dev/v1/species/Sparus%20aurata

# Search by country
curl "https://your-api.amazonaws.com/dev/v1/species?country=MT"

# Get by country
curl https://your-api.amazonaws.com/dev/v1/countries/MT/species

# Validate
curl -X POST https://your-api.amazonaws.com/dev/v1/validate \
  -H "Content-Type: application/json" \
  -d '{
    "scientific_name": "Sparus aurata",
    "country_code": "MT",
    "fao_area": 37
  }'
```

---

## 📝 **Manual Data Addition (For Testing)**

### **Add Species via AWS Console**:

1. Go to DynamoDB → fish-api-species-dev → Create item
2. Add JSON:
```json
{
  "scientific_name": "Epinephelus marginatus",
  "common_name": "Dusky grouper",
  "family": "Serranidae",
  "genus": "Epinephelus",
  "species": "marginatus",
  "spec_code": 5399,
  "water_type": "saltwater",
  "habitat": "reef-associated",
  "countries": ["MT", "ES", "IT", "GR"],
  "fao_areas": [37],
  "is_dangerous": false,
  "is_toxic": false,
  "fishbase_url": "https://www.fishbase.se/summary/5399",
  "last_updated": "2025-12-07T16:00:00Z",
  "data_quality": "verified"
}
```

3. Add to country index (fish-api-by-country-dev):
```json
{
  "country_code": "MT",
  "scientific_name": "Epinephelus marginatus",
  "common_name": "Dusky grouper",
  "spec_code": 5399,
  "water_type": "saltwater"
}
```

---

## ⚙️ **Sync Schedule**

Currently: **Disabled** (manual only)

To enable weekly sync:
```yaml
# In serverless.yml, change:
events:
  - schedule:
      rate: rate(7 days)
      enabled: true  # Change from false to true
```

---

## 📊 **Performance**

### **Current (2 species):**
- Duration: < 1 second
- Cost: Free

### **Full (35K species):**
- Duration: ~5-10 minutes
- Cost: ~$0.01 per sync
- DynamoDB writes: ~100K items
- Lambda memory: 3GB recommended

---

## 🔍 **Monitoring**

### **CloudWatch Logs:**
```
/aws/lambda/fish-api-dev-syncData
```

### **Metrics to Watch:**
- Duration
- Errors
- DynamoDB write throttles
- Memory usage

---

## 🚨 **Troubleshooting**

### **Issue**: Lambda timeout
**Solution**: Increase timeout in serverless.yml (currently 900s = 15min)

### **Issue**: Memory error
**Solution**: Increase memory (currently 3008MB = 3GB)

### **Issue**: DynamoDB throttling
**Solution**: Tables use on-demand billing, should auto-scale

### **Issue**: Parquet parsing fails
**Solution**: Use pre-processed JSON or AWS Glue

---

## 💡 **Quick Wins**

1. **Test with sample data first** ✅ (Current)
2. **Deploy and verify API works**
3. **Manually add 10-20 fish for your location**
4. **Ship MVP to users**
5. **Add full Parquet parsing later**

---

## 📚 **Resources**

- Hugging Face Dataset: https://huggingface.co/datasets/cboettig/fishbase
- Parquet.js: https://github.com/ironSource/parquetjs
- AWS Glue: https://aws.amazon.com/glue/
- FishBase: https://www.fishbase.se/

---

**Status**: ✅ MVP sync function complete  
**Next**: Deploy and test with sample data  
**Later**: Implement full Parquet parsing

