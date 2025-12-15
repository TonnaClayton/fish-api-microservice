# Species Name Updates - Superseded Combinations

## Issue

3 species were skipped during sync because they have "superseded combination" status in WoRMS. This means the taxonomic names have been updated.

## Updated Names

### 1. Sepia elegans → Rhombosepion elegans
- **Old name:** `Sepia elegans` (superseded)
- **New name:** `Rhombosepion elegans`
- **Status:** ✅ Accepted
- **AphiaID:** 1667162

### 2. Octopus macropus → Pinnoctopus macropus
- **Old name:** `Octopus macropus` (superseded)
- **New name:** `Pinnoctopus macropus`
- **Status:** ✅ Accepted
- **AphiaID:** 1805270

### 3. Sepia orbignyana → Rhombosepion orbignyanum
- **Old name:** `Sepia orbignyana` (superseded)
- **New name:** `Rhombosepion orbignyanum`
- **Status:** ✅ Accepted
- **AphiaID:** 1667212

## Why Only 9 Species?

**Original target:** 12 species  
**Accepted:** 9 species  
**Superseded:** 3 species (now updated to valid names)

The sync correctly skips superseded names to avoid using outdated taxonomy. With the updated names, all 12 species should sync successfully.

## Updated Target List

```typescript
const TARGET_SPECIES = [
  'Octopus vulgaris',           // ✅ Common octopus
  'Loligo vulgaris',            // ✅ European squid
  'Sepia officinalis',          // ✅ Common cuttlefish
  'Eledone moschata',           // ✅ Musky octopus
  'Illex coindetii',            // ✅ Broadtail shortfin squid
  'Todarodes sagittatus',       // ✅ European flying squid
  'Sepioteuthis sepioidea',     // ✅ Caribbean reef squid
  'Octopus cyanea',             // ✅ Big blue octopus
  'Rhombosepion elegans',       // ✅ Elegant cuttlefish (UPDATED)
  'Loligo forbesii',            // ✅ Veined squid
  'Pinnoctopus macropus',       // ✅ White-spotted octopus (UPDATED)
  'Rhombosepion orbignyanum',   // ✅ Pink cuttlefish (UPDATED)
];
```

## Next Sync

After updating the target list, the next sync should fetch all 12 species successfully.

---

**Note:** Taxonomic names change over time as scientists refine classifications. WoRMS maintains the most current accepted names.



