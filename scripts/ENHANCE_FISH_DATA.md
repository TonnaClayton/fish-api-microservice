# Fish Data Enhancement Script - DynamoDB Version

This script enhances existing fish data in DynamoDB using OpenAI. It adds missing fields like `toxicity_mechanism`, `description`, and other metadata to improve data quality.

## Prerequisites

1. Ensure your `.env` file contains:
   - `OPENAI_API_KEY` - Your OpenAI API key
   - AWS credentials configured (via AWS CLI, environment variables, or IAM role)

2. Install dependencies:
   ```bash
   npm install
   ```

3. Ensure AWS credentials are configured:
   ```bash
   aws configure
   # OR set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
   ```

## Usage

### Basic Usage

Enhance all fish records:
```bash
npm run enhance-fish-data
```

### Options

**Limit the number of records processed:**
```bash
npm run enhance-fish-data -- --limit=10
```

**Only process toxic fish:**
```bash
npm run enhance-fish-data -- --toxic-only
```

**Only process fish missing `toxicity_mechanism`:**
```bash
npm run enhance-fish-data -- --missing-only
```

**Dry run (preview changes without updating database):**
```bash
npm run enhance-fish-data -- --dry-run
```

**Specify AWS stage:**
```bash
npm run enhance-fish-data -- --stage=prod
```

**Combine options:**
```bash
npm run enhance-fish-data -- --toxic-only --missing-only --limit=20 --dry-run --stage=dev
```

## What the Script Does

1. **Scans DynamoDB table** `fish-api-microservice-species-{stage}` for fish records
2. **Enhances each record** using OpenAI GPT-4o-mini to generate:
   - `toxicity_mechanism` - Detailed explanation of how toxicity works (for toxic fish)
   - `description` - Comprehensive description of the fish species
   - `enhanced_metadata` object containing:
     - `distribution_regions` - Macro regions where fish is found
     - `fishing_methods` - Recommended fishing methods
     - `typical_size_cm` - Common and max sizes
     - `trophy_threshold_cm` - Angling milestone size
     - `confidence` - Confidence scores for all fields
     - `needs_review` - Flag for records needing manual review
     - `missing_fields` - List of fields that are null/unknown
     - `data_sources` - Sources of data
     - `canonical_record` - Full canonical schema

3. **Updates records** in DynamoDB with the enhanced data
4. **Processes in parallel** with configurable concurrency (default: 10)

## DynamoDB Table Structure

The script updates the `fish-api-microservice-species-{stage}` table:

**Primary Key:** `scientific_name` (String)

**Fields Updated:**
- `description` - Fish description
- `toxicity_mechanism` - Toxicity explanation (for toxic fish)
- `depth_min`, `depth_max` - Depth range (if available)
- `is_toxic` - Boolean flag
- `last_updated` - Timestamp
- `enhanced_metadata` - JSON object with all canonical data

## Example Output

The script will enhance data like this:

**Before:**
```json
{
  "scientific_name": "Acanthurus coeruleus",
  "common_name": "Blue tang surgeonfish",
  "is_toxic": true,
  "toxicity_mechanism": null,
  "description": null
}
```

**After:**
```json
{
  "scientific_name": "Acanthurus coeruleus",
  "common_name": "Blue tang surgeonfish",
  "is_toxic": true,
  "toxicity_mechanism": "Venom from spines can cause pain and swelling.",
  "description": "A vibrant blue surgeonfish found in shallow reefs...",
  "enhanced_metadata": {
    "canonical_record": { /* full canonical schema */ },
    "distribution_regions": ["Indo-Pacific", "Mediterranean Sea"],
    "fishing_methods": ["bottom bait"],
    "confidence": { /* confidence scores */ },
    "needs_review": true
  }
}
```

## Safety Features

- **Dry run mode** - Preview changes before applying
- **Parallel processing** - Processes records concurrently (configurable)
- **Error handling** - Continues processing even if individual records fail
- **Metadata preservation** - Stores full canonical record in `enhanced_metadata`
- **Progress logging** - Shows detailed progress and summary

## Cost Considerations

- Uses OpenAI GPT-4o-mini (cost-effective model)
- Processes ~10 records concurrently by default
- Estimated cost: ~$0.001-0.002 per fish record
- DynamoDB updates: Pay-per-request pricing

## Troubleshooting

**Error: Missing OpenAI API key**
- Ensure `.env` file contains `OPENAI_API_KEY`

**Error: AWS credentials not configured**
- Run `aws configure` or set environment variables
- Ensure credentials have DynamoDB read/write permissions

**Error: Table not found**
- Check the `--stage` parameter matches your deployment
- Verify table name: `fish-api-microservice-species-{stage}`

**Rate limit errors**
- Reduce concurrency: `--concurrency=5`
- The script includes retry logic, but you may need to wait

## Notes

- The script preserves existing data and only adds/updates missing fields
- `enhanced_metadata` contains the full canonical record for future use
- Only records matching your criteria will be processed
- `last_updated` timestamp is automatically updated when records are modified

