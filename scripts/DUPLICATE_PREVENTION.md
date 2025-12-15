# Duplicate Prevention in Cephalopod Sync

## How DynamoDB Handles Duplicates

### Primary Key: `scientific_name`

The DynamoDB table uses `scientific_name` as the **partition key (primary key)**. This means:

✅ **No duplicates possible** - Each `scientific_name` can only exist once  
✅ **PutRequest overwrites** - If you write an item with the same `scientific_name`, it will **update** the existing item, not create a duplicate

---

## Current Behavior

### Default: Update Mode (Overwrite)

**By default, running the sync script will:**
- ✅ **Update existing species** - If a species with the same `scientific_name` already exists, it will be overwritten with new data
- ✅ **Add new species** - If a species doesn't exist, it will be added
- ✅ **No duplicates created** - DynamoDB's primary key constraint prevents duplicates

**This is safe and expected behavior** - it ensures your data stays up-to-date.

---

## Skip Existing Mode (Optional)

If you want to **preserve existing data** and only add new species, use the `--skip-existing` flag:

### Local Script

```bash
# Skip existing species, only add new ones
npm run sync-sealife-local -- --stage=prod --skip-existing

# Update mode (default) - overwrite existing
npm run sync-sealife-local -- --stage=prod
```

### Lambda Function

Set environment variable:
```yaml
environment:
  SKIP_EXISTING: 'true'  # Skip existing species
```

---

## How Skip Existing Works

1. **Batch check** - Queries DynamoDB for existing `scientific_name` values (batches of 100)
2. **Filter** - Removes items that already exist from the write batch
3. **Write only new** - Only writes species that don't exist yet

**Performance:**
- Adds ~1-2 seconds per 100 species (for the check)
- Prevents unnecessary overwrites
- Useful for incremental updates

---

## Examples

### Scenario 1: First Sync
- **Database:** Empty
- **Sync:** 800 cephalopod species
- **Result:** All 800 species added ✅

### Scenario 2: Re-sync (Update Mode - Default)
- **Database:** 800 cephalopod species
- **Sync:** Same 800 species (maybe with updated data)
- **Result:** All 800 species **updated** (overwritten) ✅
- **No duplicates created** ✅

### Scenario 3: Re-sync (Skip Existing Mode)
- **Database:** 800 cephalopod species
- **Sync:** Same 800 species
- **Result:** 0 new species added, 800 skipped ✅
- **Existing data preserved** ✅

### Scenario 4: Incremental Sync (Skip Existing)
- **Database:** 800 cephalopod species
- **Sync:** 800 existing + 50 new species
- **Result:** 50 new species added, 800 skipped ✅

---

## Recommendation

### Use Update Mode (Default) When:
- ✅ You want to keep data up-to-date
- ✅ You're syncing from authoritative source (WoRMS)
- ✅ You want to refresh enhanced data
- ✅ You're okay with overwriting existing records

### Use Skip Existing Mode When:
- ✅ You want to preserve existing enhanced data
- ✅ You're doing incremental updates
- ✅ You want to avoid unnecessary API calls (OpenAI enhancement)
- ✅ You're adding new species only

---

## Cost Considerations

### Update Mode (Default)
- **OpenAI API:** Will re-enhance all species (even existing ones)
- **Cost:** ~$1.60 per full sync (800 species)
- **Use case:** Full refresh of all data

### Skip Existing Mode
- **OpenAI API:** Only enhances new species
- **Cost:** ~$0.10 per sync (50 new species)
- **Use case:** Incremental updates

---

## Summary

✅ **No duplicates will be created** - DynamoDB primary key prevents this  
✅ **Default behavior:** Updates existing species (overwrites)  
✅ **Optional:** Use `--skip-existing` to preserve existing data  
✅ **Safe to run multiple times** - Won't create duplicates either way  

The sync is **idempotent** - you can run it multiple times safely! 🎯



