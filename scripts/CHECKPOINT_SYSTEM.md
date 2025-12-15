# Checkpoint System for Cephalopod Enhancement

## Problem Solved

When the sync script crashes (e.g., OpenAI quota limit), species that were already enhanced via ChatGPT are lost because:
- They weren't saved to DynamoDB yet (script crashed before Step 3)
- ChatGPT doesn't have a queryable history
- Re-running would waste API calls re-enhancing the same species

## Solution: Local Checkpoint File

The sync script now automatically saves a **checkpoint file** after each successful enhancement. This file tracks which species were enhanced, even if they weren't saved to DynamoDB yet.

---

## How It Works

### Automatic Checkpoint Saving

1. **During Enhancement**: After each successful enhancement, the species name is added to `.checkpoints/enhanced-cephalopods-{stage}.json`
2. **On Resume**: Before enhancing, the script loads the checkpoint and skips already-enhanced species
3. **Combined Check**: Checks both checkpoint file AND DynamoDB (whichever has the species, skip it)

### Checkpoint File Location

```
.checkpoints/enhanced-cephalopods-prod.json
.checkpoints/enhanced-cephalopods-dev.json
```

**Note**: `.checkpoints/` is in `.gitignore` - checkpoint files are local only.

---

## Usage

### 1. View Current Checkpoint

See which species are tracked in the checkpoint:

```bash
npm run view-checkpoint -- --stage=prod
```

**Output:**
```
📂 Cephalopod Enhancement Checkpoint
============================================================
Stage: prod
File: .checkpoints/enhanced-cephalopods-prod.json
============================================================

📊 Checkpoint Summary:
   Total species: 700
   Created: 2025-01-10T12:34:56.789Z

📋 Enhanced Species List (700):
   1. Bathyteuthis abyssicola
   2. Bathyteuthis bacidifera
   ...
```

### 2. Extract Checkpoint from Logs

If you have the script output/logs from a previous run, extract the enhanced species:

```bash
# From a log file
cat sync-output.log | npm run extract-checkpoint -- --stage=prod

# Or pipe directly
npm run sync-sealife-local -- --stage=prod --all-world 2>&1 | tee sync.log | npm run extract-checkpoint -- --stage=prod
```

**What it does:**
- Parses log for lines like `✅ Enhanced: Species Name`
- Extracts all enhanced species
- Merges with existing checkpoint (if any)
- Saves to checkpoint file

### 3. Run Sync (Automatic Checkpoint)

The sync script automatically uses checkpoints:

```bash
npm run sync-sealife-local -- --stage=prod --all-world
```

**What happens:**
1. Loads checkpoint file (if exists)
2. Checks DynamoDB for existing enhanced species
3. Skips species found in either checkpoint OR DynamoDB
4. Only enhances new/missing species
5. Saves each enhanced species to checkpoint immediately

---

## Example Scenario

### Initial Run (Crashes at Species 700)

```bash
npm run sync-sealife-local -- --stage=prod --all-world
```

**Output:**
```
🤖 Step 2.5: Enhancing with AI...
   ✅ Enhanced: Bathyteuthis abyssicola (1 saved to DB, 1 in checkpoint)
   ✅ Enhanced: Bathyteuthis bacidifera (2 saved to DB, 2 in checkpoint)
   ...
   ✅ Enhanced: Species 700 (700 saved to DB, 700 in checkpoint)
   ❌ Enhancement error: OpenAI quota exceeded
```

**Result:**
- 700 species enhanced and saved to checkpoint
- 700 species saved to DynamoDB (incremental saves)
- Script crashed before completing all 752 species

### Resume Run (Skips Already-Enhanced)

```bash
npm run sync-sealife-local -- --stage=prod --all-world
```

**Output:**
```
📂 Loading checkpoint file...
   📂 Loaded checkpoint: 700 species already enhanced
   📅 Checkpoint date: 2025-01-10T12:34:56.789Z

🔍 Checking DynamoDB for already-enhanced species...
   ✅ Found 700 species already enhanced in DB
   ✅ Found 700 species in checkpoint file
   🎯 Total to skip: 700 species
   🎯 Will enhance: 52 new/missing species

   ⏭️  Skipped (already enhanced in checkpoint): Bathyteuthis abyssicola
   ⏭️  Skipped (already enhanced in checkpoint): Bathyteuthis bacidifera
   ...
   ✅ Enhanced: Remaining Species 701 (701 saved to DB, 701 in checkpoint)
   ...
```

**Result:**
- Skips 700 already-enhanced species (no API calls!)
- Only enhances remaining 52 species
- Saves money and time

---

## Checkpoint File Format

```json
{
  "enhanced": [
    "Bathyteuthis abyssicola",
    "Bathyteuthis bacidifera",
    ...
  ],
  "timestamp": "2025-01-10T12:34:56.789Z",
  "count": 700
}
```

---

## Benefits

✅ **No Data Loss**: Track enhanced species even if DynamoDB write fails  
✅ **Cost Savings**: Skip re-enhancing already-processed species  
✅ **Resume-Friendly**: Can stop and resume anytime  
✅ **Dual Check**: Checks both checkpoint AND DynamoDB  
✅ **Automatic**: No manual intervention needed  

---

## Manual Checkpoint Management

### Clear Checkpoint (Start Fresh)

```bash
rm .checkpoints/enhanced-cephalopods-prod.json
```

### Merge Multiple Checkpoints

The checkpoint file is just JSON - you can manually merge if needed:

```bash
# View both
npm run view-checkpoint -- --stage=prod > prod-checkpoint.txt
npm run view-checkpoint -- --stage=dev > dev-checkpoint.txt

# Manually merge JSON files if needed
```

---

## Troubleshooting

### Checkpoint Not Found

If checkpoint file doesn't exist:
- First run (no species enhanced yet)
- Checkpoint was deleted
- Wrong stage specified

**Solution**: Run sync normally - it will create a new checkpoint.

### Checkpoint Out of Sync with DynamoDB

If checkpoint has more species than DynamoDB:
- Script crashed before saving to DynamoDB
- DynamoDB writes failed (but checkpoint saved)

**Solution**: 
- Checkpoint is correct (it tracks what was enhanced)
- Re-run sync - it will save missing species to DynamoDB
- Or manually verify DynamoDB vs checkpoint

### Want to Re-enhance Everything

Clear checkpoint and re-run:

```bash
rm .checkpoints/enhanced-cephalopods-prod.json
npm run sync-sealife-local -- --stage=prod --all-world
```

---

## Summary

The checkpoint system ensures that:
1. ✅ Enhanced species are tracked locally (survives crashes)
2. ✅ Already-enhanced species are skipped (saves API costs)
3. ✅ You can resume from where you left off
4. ✅ No need to manually track what was enhanced

**Perfect for handling quota limits and crashes!** 🎯

