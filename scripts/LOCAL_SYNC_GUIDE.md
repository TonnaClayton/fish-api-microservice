# Local SeaLife Sync Guide

## ✅ Local Script Available!

You can now run the cephalopod sync **locally** from your machine, just like the enhancement script!

## Usage

### Basic Sync (with enhancement)
```bash
cd fish-api-microservice
npm run sync-sealife-local --stage=prod
```

### Sync without enhancement
```bash
npm run sync-sealife-local --stage=prod --no-enhance
```

### Dry run (test without writing to DB)
```bash
npm run sync-sealife-local --stage=prod --dry-run
```

### Sync to dev environment
```bash
npm run sync-sealife-local --stage=dev
```

## Prerequisites

1. **AWS Credentials** - Configured via `aws configure` or environment variables
2. **Environment Variables** (in `.env` file):
   ```bash
   OPENAI_API_KEY=your_key_here  # Required for enhancement
   AWS_REGION=eu-central-1        # Optional, defaults to eu-central-1
   ```

## Options

- `--stage=prod` - AWS stage (default: `prod`)
- `--no-enhance` - Skip AI enhancement (store basic data only)
- `--dry-run` - Don't write to DynamoDB, just show what would be synced

## Examples

### Test run (dry run)
```bash
# See what would be synced without actually writing
npm run sync-sealife-local --stage=prod --dry-run
```

### Sync to production
```bash
# Sync with enhancement (requires OPENAI_API_KEY)
npm run sync-sealife-local --stage=prod
```

### Sync basic data only
```bash
# Skip enhancement (no OpenAI API key needed)
npm run sync-sealife-local --stage=prod --no-enhance
```

## Output Example

```
🐙 SeaLife (Cephalopod) Data Sync - Local Script
============================================================
Stage: prod
Table: fish-api-microservice-species-prod
Region: eu-central-1
Dry run: NO
Enhancement: ENABLED
============================================================

📥 Step 1: Fetching species from WoRMS API...
   ✅ Fetched 12 species

🔄 Step 2: Transforming species data...
   ✅ Transformed: Octopus vulgaris
   ✅ Transformed: Loligo vulgaris
   ...
✅ Transformed 12 species

🤖 Step 2.5: Enhancing with AI...
   This will only enhance 12 cephalopods (cost-effective!)
   🤖 Enhancing: Octopus vulgaris (Octopus vulgaris)
   ✅ Enhanced data received
   ✅ Enhanced: Octopus vulgaris
   ...
✅ Enhanced 12 species, 0 failed (stored basic data)

📤 Step 3: Loading into DynamoDB...
   ✅ Loaded 12 cephalopod species

🎉 Sync complete!
   Duration: 145s (2m 25s)
   Species loaded: 12
   Enhanced: 12
   Basic only: 0
```

## Benefits of Local Script

✅ **Test before deploying** - Run locally first  
✅ **No Lambda deployment needed** - Just run the script  
✅ **Easier debugging** - Full console output  
✅ **Cost control** - Only pay for what you use  
✅ **Dry run support** - Test without writing to DB  

## Comparison: Local vs Lambda

| Feature | Local Script | Lambda Function |
|---------|-------------|-----------------|
| **Setup** | npm install | serverless deploy |
| **Cost** | Your machine | AWS Lambda |
| **Debugging** | Easy (console) | CloudWatch logs |
| **Speed** | Depends on your machine | AWS infrastructure |
| **Best for** | Testing, one-time syncs | Automated, scheduled |

## Troubleshooting

### "Missing OpenAI API key"
- Add `OPENAI_API_KEY` to your `.env` file
- Or use `--no-enhance` to skip enhancement

### "Requested resource not found" (DynamoDB)
- Check AWS credentials: `aws sts get-caller-identity`
- Verify table exists: `aws dynamodb list-tables --region eu-central-1`
- Check stage: Use `--stage=dev` if table is in dev

### "Access Denied"
- Check IAM permissions for DynamoDB
- Verify AWS credentials are configured

---

**Perfect for testing before running in Lambda!** 🎯



