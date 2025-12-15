# Logging Guide: Understanding Script Output

## How to Tell If It's Calling OpenAI or Using Checkpoint

The script now has **clear visual indicators** to show exactly what's happening:

---

## Visual Indicators

### 🤖 [OPENAI] = **Actually Calling OpenAI API**
- **Costs money** (API usage)
- Takes 2-3 seconds per species
- Shows BEFORE the call happens

### 💾 [CHECKPOINT] = **Restoring from Checkpoint**
- **FREE** (no API call)
- Instant (no wait time)
- Using previously enhanced data

### ⏭️ [SKIP] = **Already in DynamoDB**
- **FREE** (no API call)
- Instant
- Already persisted, skipping entirely

---

## Example Output

### At Start (Summary)

```
🤖 Step 2.5: Enhancing with AI (with incremental saves)...
   This will only enhance 752 cephalopods (cost-effective!)
   💾 Saving to DynamoDB incrementally (every 25 items) to prevent data loss...

   📂 Loading checkpoint file...
   📂 Loaded checkpoint: 700 species with enhanced data
   📅 Checkpoint date: 2025-01-10T12:45:03.123Z

   🔍 Checking DynamoDB for already-enhanced species...
   ✅ Found 0 species already enhanced in DB
   ✅ Found 700 species in checkpoint file (with saved enhanced data)
   🎯 Total to skip: 700 species
   🎯 Will restore from checkpoint: 700 species (no OpenAI calls)
   🎯 Will enhance via OpenAI: 52 new/missing species

   📊 Progress indicators:
      🤖 [OPENAI] = Calling OpenAI API (costs money)
      💾 [CHECKPOINT] = Restoring from checkpoint (free, no API call)
      ⏭️  [SKIP] = Already in DynamoDB (skipped)
```

### During Processing

```
   💾 [CHECKPOINT] Restored: Bathyteuthis abyssicola (no OpenAI call, 1 saved to DB)
   💾 [CHECKPOINT] Restored: Bathyteuthis bacidifera (no OpenAI call, 2 saved to DB)
   💾 [CHECKPOINT] Restored: Bathyteuthis berryi (no OpenAI call, 3 saved to DB)
   ...
   💾 [CHECKPOINT] Restored: Species 700 (no OpenAI call, 700 saved to DB)
   
   🤖 [OPENAI] Enhancing: Species 701...
   ✅ [OPENAI] Enhanced: Species 701 (701 saved to DB, 701 in checkpoint)
   
   🤖 [OPENAI] Enhancing: Species 702...
   ✅ [OPENAI] Enhanced: Species 702 (702 saved to DB, 702 in checkpoint)
   ...
```

---

## What to Look For

### ✅ **Good Signs (Using Checkpoint)**

```
💾 [CHECKPOINT] Restored: Species Name (no OpenAI call, X saved to DB)
```

- **No wait time** (instant)
- **No API costs**
- **Fast processing**

### ⚠️ **API Calls (Costs Money)**

```
🤖 [OPENAI] Enhancing: Species Name...
✅ [OPENAI] Enhanced: Species Name (X saved to DB, Y in checkpoint)
```

- **Takes 2-3 seconds** (you'll see the delay)
- **Costs money** (API usage)
- **Shows "Enhancing..." before the call**

---

## Quick Reference

| Indicator | Meaning | Cost | Speed |
|-----------|---------|------|-------|
| 🤖 [OPENAI] | Calling OpenAI API | 💰 Costs money | ⏱️ 2-3 seconds |
| 💾 [CHECKPOINT] | Using saved data | ✅ FREE | ⚡ Instant |
| ⏭️ [SKIP] | Already in DB | ✅ FREE | ⚡ Instant |

---

## Real-World Example

### Scenario: Resuming After Crash at Species 700

**Output you'll see:**

```
📂 Loading checkpoint file...
   📂 Loaded checkpoint: 700 species with enhanced data

🎯 Will restore from checkpoint: 700 species (no OpenAI calls)
🎯 Will enhance via OpenAI: 52 new/missing species

   💾 [CHECKPOINT] Restored: Species 1 (no OpenAI call, 1 saved to DB)
   💾 [CHECKPOINT] Restored: Species 2 (no OpenAI call, 2 saved to DB)
   ... (700 lines, all instant, no API calls)
   💾 [CHECKPOINT] Restored: Species 700 (no OpenAI call, 700 saved to DB)
   
   🤖 [OPENAI] Enhancing: Species 701...     ← Notice the delay here
   ✅ [OPENAI] Enhanced: Species 701 (701 saved to DB, 701 in checkpoint)
   
   🤖 [OPENAI] Enhancing: Species 702...     ← Another delay
   ✅ [OPENAI] Enhanced: Species 702 (702 saved to DB, 702 in checkpoint)
   ...
```

**What this tells you:**
- ✅ First 700 species: Restored from checkpoint (FREE, instant)
- 💰 Last 52 species: Actually calling OpenAI (costs money, takes time)

---

## Monitoring Tips

### 1. **Watch the Speed**
- **Instant** = Using checkpoint (no API call)
- **2-3 second delay** = Calling OpenAI

### 2. **Watch the Indicators**
- `🤖 [OPENAI]` = API call happening
- `💾 [CHECKPOINT]` = Using saved data
- `⏭️ [SKIP]` = Already in DB

### 3. **Check the Summary at Start**
The script tells you upfront:
- How many will be restored (free)
- How many will be enhanced (costs money)

---

## Summary

**You'll know it's calling OpenAI when you see:**
- 🤖 `[OPENAI]` indicator
- "Enhancing..." message
- 2-3 second delay per species

**You'll know it's using checkpoint when you see:**
- 💾 `[CHECKPOINT]` indicator
- "Restored" message
- Instant processing (no delay)

**The script makes it crystal clear!** 🎯

