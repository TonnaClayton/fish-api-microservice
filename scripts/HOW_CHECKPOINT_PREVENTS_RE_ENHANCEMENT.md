# How Checkpoint Prevents Re-Calling OpenAI

## The Problem

When the script crashes at species 700:
- ✅ Species 1-700: Enhanced via OpenAI (cost incurred)
- ❌ Species 1-700: NOT saved to DynamoDB (script crashed)
- ❌ Species 701-752: Not enhanced yet

**Without checkpoint**: Re-running would re-enhance all 752 species (waste $700 worth of API calls!)

**With checkpoint**: Only enhances 701-752 (saves $700 worth of API calls!)

---

## The Solution: Checkpoint Check BEFORE OpenAI Call

### Code Flow (Step-by-Step)

```typescript
// STEP 1: Load checkpoint at start
const checkpointEnhanced = loadCheckpoint();  // Loads: ["Species1", "Species2", ..., "Species700"]

// STEP 2: Combine with DynamoDB check
const allAlreadyEnhanced = new Set([...checkpointEnhanced, ...existingEnhanced]);
// Result: Set containing all 700 species from checkpoint

// STEP 3: Loop through each species
for (let i = 0; i < basicSpecies.length; i++) {
  const basicFish = basicSpecies[i];
  
  // ⚠️ CRITICAL CHECK: Happens BEFORE OpenAI call
  if (allAlreadyEnhanced.has(basicFish.scientific_name)) {
    // ✅ SKIP ENTIRE ENHANCEMENT BLOCK
    console.log(`⏭️  Skipped (already enhanced): ${basicFish.scientific_name}`);
    continue;  // ← Goes to next species, NEVER calls OpenAI
  }
  
  // ❌ This code ONLY runs if species is NOT in checkpoint
  try {
    const canonical = await enhanceSpecies(fishWithType);  // ← OpenAI API call
    // ... rest of enhancement logic
  }
}
```

---

## Visual Flow Diagram

### First Run (Crashes at Species 700)

```
Species 1:  Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
Species 2:  Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
...
Species 700: Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
Species 701: Check checkpoint → ❌ Not found → Call OpenAI → ❌ CRASH (quota exceeded)
```

**Checkpoint file now contains**: `["Species1", "Species2", ..., "Species700"]`

### Second Run (Resumes from Species 701)

```
Species 1:  Check checkpoint → ✅ FOUND → Skip OpenAI → ⏭️  Continue to next
Species 2:  Check checkpoint → ✅ FOUND → Skip OpenAI → ⏭️  Continue to next
...
Species 700: Check checkpoint → ✅ FOUND → Skip OpenAI → ⏭️  Continue to next
Species 701: Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
Species 702: Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
...
Species 752: Check checkpoint → ❌ Not found → Call OpenAI → ✅ Enhanced → Save to checkpoint
```

**Result**: Only 52 OpenAI calls (species 701-752), not 752!

---

## Key Code Location

The critical check happens **BEFORE** the OpenAI call:

```typescript:468:477:scripts/sync-sealife-local.ts
// Skip if already enhanced (check both checkpoint and DynamoDB)
if (allAlreadyEnhanced.has(basicFish.scientific_name)) {
  skippedExisting++;
  // Don't add to transformedSpecies or save - preserve existing enhanced data
  const source = checkpointEnhanced.has(basicFish.scientific_name) 
    ? 'checkpoint' 
    : 'DynamoDB';
  console.log(`   ⏭️  Skipped (already enhanced in ${source}): ${basicFish.scientific_name}`);
  continue;  // ← EXITS LOOP ITERATION, NEVER REACHES LINE 480
}

try {
  const canonical = await enhanceSpecies(fishWithType);  // ← LINE 480: Only reached if NOT in checkpoint
```

**The `continue` statement on line 476** is the key:
- It immediately jumps to the next iteration of the loop
- It **never executes** line 480 (`enhanceSpecies()`)
- Therefore, **no OpenAI API call is made**

---

## Timeline Example

### Run 1: Initial Enhancement (Crashes)

```
12:00:00 - Start sync
12:00:05 - Species 1: Call OpenAI → Success → Save checkpoint → Save to DB
12:00:08 - Species 2: Call OpenAI → Success → Save checkpoint → Save to DB
...
12:45:00 - Species 700: Call OpenAI → Success → Save checkpoint → Save to DB
12:45:03 - Species 701: Call OpenAI → ❌ ERROR: Quota exceeded
12:45:03 - Script crashes

Checkpoint file: .checkpoints/enhanced-cephalopods-prod.json
Contains: 700 species names
```

### Run 2: Resume (Next Day, Quota Reset)

```
09:00:00 - Start sync
09:00:01 - Load checkpoint: Found 700 species
09:00:05 - Species 1: Check checkpoint → ✅ Found → Skip OpenAI → Continue
09:00:05 - Species 2: Check checkpoint → ✅ Found → Skip OpenAI → Continue
...
09:00:30 - Species 700: Check checkpoint → ✅ Found → Skip OpenAI → Continue
09:00:30 - Species 701: Check checkpoint → ❌ Not found → Call OpenAI → Success
09:00:33 - Species 702: Check checkpoint → ❌ Not found → Call OpenAI → Success
...
09:15:00 - Species 752: Check checkpoint → ❌ Not found → Call OpenAI → Success
09:15:00 - Complete!

Total OpenAI calls: 52 (only species 701-752)
```

---

## Why This Works

### 1. Checkpoint is Saved IMMEDIATELY After Enhancement

```typescript:494:495:scripts/sync-sealife-local.ts
// Add to checkpoint immediately (survives crashes)
addToCheckpoint(basicFish.scientific_name, checkpointEnhanced);
```

This happens **right after** the OpenAI call succeeds, **before** DynamoDB write completes. So even if DynamoDB write fails, the checkpoint is saved.

### 2. Checkpoint is Loaded BEFORE Enhancement Loop

```typescript:445:446:scripts/sync-sealife-local.ts
// Load checkpoint from local file (tracks what was enhanced even if not saved to DB)
const checkpointEnhanced = loadCheckpoint();
```

This creates a `Set` of already-enhanced species **before** we start the loop.

### 3. Check Happens BEFORE OpenAI Call

```typescript:469:477:scripts/sync-sealife-local.ts
if (allAlreadyEnhanced.has(basicFish.scientific_name)) {
  // Skip entire block
  continue;  // ← Never reaches enhanceSpecies() below
}

// This only runs if species NOT in checkpoint
const canonical = await enhanceSpecies(fishWithType);  // ← OpenAI call
```

The `continue` statement ensures the OpenAI call is **never reached** for species in the checkpoint.

---

## Proof: Checkpoint File Structure

After first run (crashed at 700):

```json
{
  "enhanced": [
    "Bathyteuthis abyssicola",
    "Bathyteuthis bacidifera",
    ...
    "Species 700"
  ],
  "timestamp": "2025-01-10T12:45:03.123Z",
  "count": 700
}
```

On second run, this file is loaded and checked **before** each OpenAI call.

---

## Summary

✅ **Checkpoint is saved immediately** after each successful OpenAI enhancement  
✅ **Checkpoint is loaded at start** before the enhancement loop  
✅ **Check happens BEFORE OpenAI call** - if species in checkpoint, skip entire enhancement block  
✅ **`continue` statement** ensures OpenAI is never called for checkpointed species  
✅ **Result**: No wasted API calls, no duplicate costs  

**The checkpoint acts as a "memory" of what was already enhanced, even if DynamoDB doesn't have it yet!**

