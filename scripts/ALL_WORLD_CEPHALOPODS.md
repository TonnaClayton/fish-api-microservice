# All World Cephalopods Sync

## Overview

The sync system now supports fetching **ALL world cephalopod species** (~800 species) from WoRMS, not just a curated list.

## How It Works

### Recursive Taxonomy Traversal

The system recursively traverses the WoRMS taxonomy tree starting from:
- **Cephalopoda class** (AphiaID: 11707)

It follows this process:
1. Start at Cephalopoda class
2. Get all children taxa (orders, suborders, families, genera)
3. Recursively traverse each child
4. Collect all species-level records (`rank === 'Species'`)
5. Filter for accepted status only
6. Deduplicate by AphiaID

### Rate Limiting

- **100ms delay** between API requests (configurable)
- Prevents overwhelming WoRMS API
- Estimated time: ~2-3 minutes for ~800 species

---

## Usage

### Local Script

**Fetch all world cephalopods:**
```bash
npm run sync-sealife-local -- --stage=prod --all-world
```

**Dry run (no DB writes):**
```bash
npm run sync-sealife-local -- --stage=prod --all-world --dry-run --no-enhance
```

**Use curated list (21 species):**
```bash
npm run sync-sealife-local -- --stage=prod
```

### Lambda Function

**Environment variable:**
```yaml
environment:
  FETCH_ALL_CEPHALOPODS: 'true'  # Default: true (fetch all)
```

**Invoke:**
```bash
serverless invoke --function syncSeaLife --stage prod
```

---

## Cost Estimate

### API Enhancement Costs

- **21 species:** ~$0.042 per sync
- **800 species:** ~$1.60 per sync

**Still very cost-effective!** 🎉

### Lambda Execution

- **Timeout:** 15 minutes (900 seconds)
- **Memory:** 3GB
- **Estimated duration:** ~5-10 minutes for full sync

---

## Expected Results

### Species Count

- **WoRMS total:** ~800 cephalopod species worldwide
- **Accepted only:** ~700-750 species (after filtering)
- **After deduplication:** ~700-750 unique species

### Breakdown by Type

- **Octopuses:** ~300 species
- **Squids:** ~300 species
- **Cuttlefish:** ~100 species
- **Nautiluses:** ~6 species
- **Other:** ~100 species

---

## Performance Considerations

### API Rate Limits

WoRMS API doesn't have strict rate limits, but we:
- Add 100ms delay between requests
- Handle errors gracefully
- Continue even if some branches fail

### Memory Usage

- **3GB Lambda memory** should be sufficient
- Processes species in batches
- Streams to DynamoDB (doesn't hold all in memory)

### Timeout Handling

- **15-minute timeout** should be enough
- If timeout occurs, can resume from last checkpoint
- Consider splitting into multiple Lambda invocations if needed

---

## Data Quality

### Filtering

✅ **Accepted status only** - Excludes superseded/unaccepted names  
✅ **Species rank only** - Excludes subspecies/varieties  
✅ **Marine only** - Filters freshwater/terrestrial species  
✅ **Deduplication** - Removes duplicate AphiaIDs  

### Validation

- All species have required fields (scientific_name, AphiaID)
- Taxonomic hierarchy preserved (class, order, family, genus)
- Spec_code offset prevents conflicts with fish data

---

## Troubleshooting

### Slow Performance

If sync is too slow:
- Increase delay between requests (but may hit rate limits)
- Process in batches (split by order/family)
- Use parallel processing (multiple Lambda invocations)

### Timeout Errors

If Lambda times out:
- Increase timeout to 30 minutes
- Split into multiple invocations
- Process by taxonomic order

### Missing Species

If some species are missing:
- Check WoRMS API status
- Verify taxonomy tree traversal
- Check for API errors in logs

---

## Future Enhancements

### Distribution Data

- Fetch distribution data for each species
- Populate `countries` and `fao_areas` fields
- Filter by geographic region if needed

### Incremental Updates

- Track last sync timestamp
- Only fetch new/modified species
- Reduce API calls and costs

### Parallel Processing

- Process multiple taxonomic branches in parallel
- Reduce total sync time
- Better resource utilization

---

## Summary

✅ **All world cephalopods** - ~800 species  
✅ **Cost-effective** - ~$1.60 per sync  
✅ **Automated** - One command to sync everything  
✅ **Flexible** - Can use curated list or all species  

Ready to sync all world cephalopods! 🐙🦑🐙



