# Query Enhanced Cephalopods in DynamoDB

## Quick Check

Check which cephalopod species already have enhanced data:

```bash
# Check production database
npm run list-enhanced-cephalopods -- --stage=prod

# Check dev database
npm run list-enhanced-cephalopods -- --stage=dev
```

## What It Shows

- ✅ **Total enhanced cephalopods** found in database
- ✅ **List of species** with enhanced data
- ✅ **Status indicators**: 
  - 📝 desc = has description
  - ✨ meta = has enhanced_metadata
- ✅ **Description preview** for each species

## Export to JSON

Export the list to a JSON file:

```bash
npm run list-enhanced-cephalopods -- --stage=prod --json
```

This creates: `enhanced-cephalopods-prod-{timestamp}.json`

## How It Works

The script:
1. Scans DynamoDB table for cephalopods (`species_type = 'cephalopod'`)
2. Filters for items with `description` OR `enhanced_metadata`
3. Shows summary and detailed list

## Integration with Sync Script

The `sync-sealife-local.ts` script **automatically** uses this same logic:
- Before enhancing, it checks DynamoDB for existing enhanced species
- Skips enhancement for species that already have enhanced data
- Only enhances new/missing species

So you don't need to manually check - the sync script does it automatically!

## Example Output

```
📊 Results:
   Total scanned: 34270 items
   Enhanced cephalopods found: 12
   With description: 12
   With enhanced_metadata: 12

📋 Enhanced Species List:
   1. Eledone moschata
      Status: 📝 desc, ✨ meta
      Preview: Eledone moschata, commonly known as the musky octopus...
```

## Use Cases

1. **Verify what was saved** before hitting quota limits
2. **Check progress** during long sync operations
3. **Audit** which species have enhanced data
4. **Plan** which species still need enhancement

