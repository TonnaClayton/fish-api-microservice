# Backend Compatibility - Fish Data Enhancement Script

## ✅ **NO BREAKING CHANGES**

The enhancement script is designed to be **100% backward compatible** with `lishka-backend`. It will **NOT** break your backend.

## 🔒 **Protected Fields (Never Updated)**

The script **preserves** all backend-critical fields:

| Field | Backend Expectation | Script Behavior |
|-------|-------------------|-----------------|
| `water_type` | `"saltwater" \| "freshwater" \| "mixed"` | ✅ **PRESERVED** - Not updated |
| `countries` | `string[]` (country codes) | ✅ **PRESERVED** - Not updated |
| `fao_areas` | `number[]` (FAO area numbers) | ✅ **PRESERVED** - Not updated |
| `common_name` | `string` | ✅ **PRESERVED** - Not updated |
| `scientific_name` | `string` | ✅ **PRESERVED** - Not updated |
| `family`, `genus`, `species` | `string` | ✅ **PRESERVED** - Not updated |
| `spec_code` | `number` | ✅ **PRESERVED** - Not updated |

## ➕ **New Fields Added (Safe)**

The script only **adds** new fields or updates safe fields:

| Field | Type | Purpose |
|-------|------|---------|
| `description` | `string` | Enhanced fish description (was `null` before) |
| `toxicity_mechanism` | `string \| null` | Detailed toxicity explanation (if toxic) |
| `is_toxic` | `boolean` | Updated if canonical record indicates toxicity |
| `depth_min`, `depth_max` | `number` | Updated if canonical record provides depth |
| `enhanced_metadata` | `object` | **NEW** - Contains canonical record and enrichment data |

## 📦 **Enhanced Metadata Structure**

The `enhanced_metadata` field contains supplementary data that does NOT replace original fields:

```typescript
{
  enhanced_metadata: {
    canonical_record: { /* Full canonical fish record */ },
    enriched_at: "2025-12-10T...",
    distribution_regions: ["Mediterranean Sea", "Eastern Atlantic"], // NEW - supplements countries
    fishing_methods: ["bottom bait", "jigging"], // NEW
    typical_size_cm: { common: 40, max: 100 }, // NEW
    trophy_threshold_cm: 70, // NEW
    confidence: { /* confidence scores */ }, // NEW
    needs_review: false, // NEW
    missing_fields: [], // NEW
    data_sources: [ /* data sources */ ], // NEW
    image_filename: "dentexdentex.png" // NEW
  }
}
```

## 🔍 **How Backend Uses Data**

### Backend Expectations (`lishka-backend/src/services/fish/client.ts`):

```typescript
interface FishSpecies {
  water_type: "freshwater" | "saltwater" | "mixed"; // ✅ PRESERVED
  countries: string[]; // ✅ PRESERVED
  fao_areas: number[]; // ✅ PRESERVED
  is_toxic?: boolean; // ✅ SAFELY UPDATED (if needed)
  // ... other fields
}
```

### Backend Usage:
1. **Filtering by water type**: Uses `water_type` field → ✅ **Works** (preserved)
2. **Country validation**: Uses `countries` array → ✅ **Works** (preserved)
3. **FAO area validation**: Uses `fao_areas` array → ✅ **Works** (preserved)
4. **Toxicity checks**: Uses `is_toxic` → ✅ **Works** (safely updated)

## ⚠️ **Important Notes**

### Canonical Record vs DynamoDB Fields

The **canonical record** (stored in `enhanced_metadata.canonical_record`) uses different terminology:
- `water_type: "marine"` (in canonical) vs `water_type: "saltwater"` (in DynamoDB)
- `distribution_regions: ["Mediterranean Sea"]` (in canonical) vs `countries: ["MT", "IT"]` (in DynamoDB)
- `fao_areas: ["37", "27"]` (strings in canonical) vs `fao_areas: [37, 27]` (numbers in DynamoDB)

**This is intentional** - the canonical record is supplementary data. The backend continues to use the original DynamoDB fields.

### Safety Safeguards

The script includes runtime safety checks:
- ✅ Validates that protected fields are never overwritten
- ✅ Only updates safe fields (`description`, `toxicity_mechanism`, etc.)
- ✅ Stores canonical data separately in `enhanced_metadata`

## 🧪 **Testing Recommendations**

Before running on production:

1. **Test with `--dry-run`**:
   ```bash
   npm run enhance-fish-data -- --limit=5 --dry-run
   ```

2. **Verify backend still works**:
   - Check that `water_type` filtering still works
   - Check that country validation still works
   - Check that FAO area queries still work

3. **Check enhanced data**:
   - Verify `description` is populated
   - Verify `toxicity_mechanism` is populated for toxic fish
   - Verify `enhanced_metadata` contains canonical record

## 📊 **Example: Before/After**

### Before Enhancement:
```json
{
  "scientific_name": "Dentex dentex",
  "common_name": "Common dentex",
  "water_type": "saltwater",
  "countries": ["MT", "IT", "GR"],
  "fao_areas": [37, 27],
  "description": null,
  "toxicity_mechanism": null
}
```

### After Enhancement:
```json
{
  "scientific_name": "Dentex dentex", // ✅ PRESERVED
  "common_name": "Common dentex", // ✅ PRESERVED
  "water_type": "saltwater", // ✅ PRESERVED (NOT changed to "marine")
  "countries": ["MT", "IT", "GR"], // ✅ PRESERVED (NOT replaced with distribution_regions)
  "fao_areas": [37, 27], // ✅ PRESERVED (NOT changed to strings or null)
  "description": "Common dentex is a demersal fish...", // ➕ ADDED
  "toxicity_mechanism": null, // ➕ ADDED (null for non-toxic)
  "enhanced_metadata": { // ➕ NEW FIELD
    "canonical_record": { /* ... */ },
    "distribution_regions": ["Mediterranean Sea", "Eastern Atlantic"], // ➕ SUPPLEMENTS countries
    "fishing_methods": ["bottom bait", "jigging"] // ➕ NEW DATA
  }
}
```

## ✅ **Conclusion**

**Your backend will continue to work exactly as before.** The enhancement script:
- ✅ Preserves all backend-critical fields
- ✅ Only adds new fields or updates safe fields
- ✅ Includes runtime safety checks
- ✅ Stores enhanced data separately in `enhanced_metadata`

The canonical record in `enhanced_metadata` provides additional enrichment data that can be used by future features, but does not interfere with existing backend functionality.

