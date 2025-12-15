# Expanding the Cephalopod Species List

## Current Status

**Currently syncing:** 12 species (common Mediterranean cephalopods)  
**WoRMS total:** ~800 cephalopod species worldwide  
**Reason:** We started with a curated list of the most common/commercial species

---

## Why Only 12?

The 12 species were chosen as a **starting point** because they are:
- ✅ Most common in the Mediterranean
- ✅ Commercially important (fished/eaten)
- ✅ Well-documented
- ✅ Easy to identify

**This is NOT a limitation of WoRMS API** - there are hundreds more cephalopods available!

---

## How Many Cephalopods Exist?

- **Worldwide:** ~800 species
- **Mediterranean Sea:** ~50-100 species (estimated)
- **Common/Commercial:** ~20-30 species

---

## Expanding the List

### Option 1: Add More Common Mediterranean Species

Here are additional common Mediterranean cephalopods we could add:

**Octopuses:**
- `Callistoctopus macropus` (White-spotted octopus) - Already have Pinnoctopus macropus
- `Octopus salutii` (Salutii's octopus)
- `Scaeurgus unicirrhus` (Single-finned octopus)

**Squids:**
- `Alloteuthis media` (Midsize squid)
- `Alloteuthis subulata` (European common squid)
- `Loligo reynaudii` (Cape Hope squid)
- `Rossia macrosoma` (Stout bobtail squid)
- `Sepiola rondeletii` (Dwarf bobtail squid)

**Cuttlefish:**
- `Sepia bertheloti` (African cuttlefish)
- `Sepia hierredda` (Giant cuttlefish)
- `Sepia pharaonis` (Pharaoh cuttlefish)

**Total potential:** ~25-30 common Mediterranean species

### Option 2: Query All Mediterranean Cephalopods

We could query WoRMS for all cephalopods found in FAO area 37 (Mediterranean):

```typescript
// Get all cephalopod species in Mediterranean
// Would require distribution data from WoRMS
```

### Option 3: Add by Family/Order

We could add all species from common families:
- **Octopodidae** (octopuses) - ~50 species
- **Loliginidae** (squids) - ~50 species  
- **Sepiidae** (cuttlefish) - ~100 species

---

## Recommendation

**Start with Option 1** - Add 10-15 more common Mediterranean species:

1. **Most common** - Species users are likely to encounter
2. **Cost-effective** - Only enhance what's needed (~25-30 total)
3. **Manageable** - Not overwhelming the database
4. **Quality over quantity** - Better to have well-enhanced common species

---

## How to Add More Species

### Step 1: Research Common Species
- Check Mediterranean fishing guides
- Look at commercial catch data
- Consult marine biology resources

### Step 2: Verify in WoRMS
```bash
# Test each species
curl "https://www.marinespecies.org/rest/AphiaRecordsByName/Alloteuthis%20media?like=false"
```

### Step 3: Update Target List
Add to `TARGET_SPECIES` array in:
- `src/functions/sync/sync-sealife.ts`
- `scripts/sync-sealife-local.ts`

### Step 4: Re-sync
```bash
npm run sync-sealife-local -- --stage=prod
```

---

## Current List (12 species)

✅ **Octopuses (4):**
- Octopus vulgaris
- Eledone moschata
- Octopus cyanea
- Pinnoctopus macropus

✅ **Squids (5):**
- Loligo vulgaris
- Illex coindetii
- Todarodes sagittatus
- Sepioteuthis sepioidea
- Loligo forbesii

✅ **Cuttlefish (3):**
- Sepia officinalis
- Rhombosepion elegans
- Rhombosepion orbignyanum

---

## Suggested Additions

**High Priority (Common & Commercial):**
1. `Alloteuthis subulata` - European common squid
2. `Sepia bertheloti` - African cuttlefish
3. `Sepiola rondeletii` - Dwarf bobtail squid
4. `Rossia macrosoma` - Stout bobtail squid
5. `Octopus salutii` - Salutii's octopus

**Medium Priority:**
6. `Alloteuthis media` - Midsize squid
7. `Sepia hierredda` - Giant cuttlefish
8. `Sepia pharaonis` - Pharaoh cuttlefish
9. `Scaeurgus unicirrhus` - Single-finned octopus
10. `Loligo reynaudii` - Cape Hope squid

**Total with additions:** ~22-25 species

---

## Cost Consideration

- **Current:** 12 species × ~$0.002 = ~$0.024 per sync
- **With additions:** 25 species × ~$0.002 = ~$0.05 per sync
- **Still very cost-effective!**

---

## Next Steps

1. **Research** - Find most common Mediterranean cephalopods
2. **Verify** - Check each in WoRMS API
3. **Update** - Add to TARGET_SPECIES list
4. **Test** - Dry run with expanded list
5. **Sync** - Run actual sync

Would you like me to:
- ✅ Research and add more common Mediterranean species?
- ✅ Create a script to discover all Mediterranean cephalopods?
- ✅ Keep the current 12 as-is?



