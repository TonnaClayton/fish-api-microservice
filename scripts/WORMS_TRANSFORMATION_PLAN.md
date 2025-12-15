# WoRMS to DynamoDB Transformation Plan

## ✅ Approach: Unified Table Structure

**Decision:** Store cephalopods in the **same DynamoDB table** as fish, with a `species_type` field to distinguish them.

### Benefits:
1. ✅ **Same data structure** - Minimal backend changes needed
2. ✅ **Unified queries** - Backend can query both fish and cephalopods together
3. ✅ **Consistent API** - Frontend doesn't need special handling
4. ✅ **Easy filtering** - Can filter by `species_type` or `class === 'Cephalopoda'`
5. ✅ **Reuse existing code** - Same indexes, same query patterns

---

## Data Structure Mapping

### WoRMS → FishSpecies Transformation

| WoRMS Field | FishSpecies Field | Notes |
|------------|-------------------|-------|
| `scientificname` | `scientific_name` | Direct mapping |
| `genus` | `genus` | Extract from scientific name |
| `species` | `species` | Extract from scientific name |
| `family` | `family` | Direct mapping |
| `order` | `order` | Direct mapping |
| `class` | `class` | Should be "Cephalopoda" |
| `AphiaID` | `spec_code` | Offset: `1000000 + AphiaID` (to avoid conflicts) |
| `isMarine` + `isBrackish` | `water_type` | Logic: marine → saltwater, marine+brackish → brackish |
| `url` | `fishbase_url` | WoRMS URL instead of FishBase |
| - | `species_type` | Set to `'cephalopod'` |
| - | `common_name` | Use scientific name or fetch from common names API |
| - | `countries` | Fetch from distribution API |
| - | `fao_areas` | Fetch from distribution API |

### Fields Not Available from WoRMS:
- `max_length_cm` - Not in basic WoRMS data
- `max_weight_kg` - Not in basic WoRMS data
- `common_length_cm` - Not in basic WoRMS data
- `vulnerability` - Not in basic WoRMS data
- `image_url` - WoRMS doesn't provide images directly
- `description` - Would need additional API calls

**Solution:** These can be left as `undefined` or enhanced later with additional data sources.

---

## Implementation Steps

### ✅ Step 1: Update Type Definition
**File:** `src/types/fish.ts`
- Add `species_type?: 'fish' | 'cephalopod'` to `FishSpecies` interface

### ✅ Step 2: Create WoRMS Client
**File:** `src/services/sealife/worms-client.ts`
- API client for WoRMS REST API
- Methods: `getSpecies()`, `getSpeciesBatch()`, `getDistribution()`

### ✅ Step 3: Create Sync Function
**File:** `src/functions/sync/sync-sealife.ts`
- Fetch cephalopod species from WoRMS
- Transform to `FishSpecies` format
- Load into DynamoDB

### ⏳ Step 4: Register Lambda Function
**File:** `serverless.yml`
- Add `syncSeaLife` function definition

### ⏳ Step 5: Update Backend Queries
**File:** `lishka-backend/src/routers/fish.ts`
- Update stream endpoints to include cephalopods
- Filter by location (Mediterranean species)
- Merge fish and cephalopod results

### ⏳ Step 6: Test End-to-End
- Run sync: `serverless invoke --function syncSeaLife --stage dev`
- Verify data in DynamoDB
- Test backend stream endpoints
- Test frontend display

---

## Spec Code Strategy

**Problem:** Fish SpecCodes are sequential (1, 2, 3...). We need unique IDs for cephalopods.

**Solution:** Use offset approach:
- Cephalopod spec_code = `1000000 + AphiaID`
- Example: Octopus vulgaris (AphiaID: 140605) → spec_code: 1140605

**Benefits:**
- ✅ No conflicts with fish SpecCodes
- ✅ Still unique and sortable
- ✅ Can identify source (if spec_code > 1000000, it's from WoRMS)

---

## Distribution Data

WoRMS provides distribution data via:
- `AphiaDistributionsByAphiaID/{id}` endpoint
- Returns: `location`, `higherGeography`, `locality`

**Challenge:** WoRMS uses location names, not ISO country codes or FAO area codes.

**Options:**
1. **Manual mapping** - Map common locations to country codes
2. **Skip for now** - Leave `countries` and `fao_areas` empty initially
3. **Enhancement script** - Create separate script to enrich distribution data

**Recommendation:** Start with empty arrays, enhance later if needed.

---

## Common Names

WoRMS doesn't provide common names in the basic species endpoint.

**Options:**
1. Use scientific name as common name initially
2. Fetch from WoRMS common names endpoint (if available)
3. Manual mapping for common species
4. Use GBIF API for common names

**Recommendation:** Use scientific name initially, enhance with manual mapping for target species.

---

## Testing Plan

### 1. Unit Tests
- Test WoRMS client methods
- Test transformation function
- Test spec_code generation

### 2. Integration Tests
- Test sync function end-to-end
- Verify DynamoDB records
- Check data structure matches FishSpecies

### 3. Manual Testing
```bash
# Sync cephalopods
serverless invoke --function syncSeaLife --stage dev

# Check DynamoDB
aws dynamodb scan \
  --table-name fish-api-microservice-species-dev \
  --filter-expression "class = :class" \
  --expression-attribute-values '{":class":{"S":"Cephalopoda"}}' \
  --region eu-central-1
```

---

## Future Enhancements

1. **Distribution Data** - Parse WoRMS distribution to populate countries/FAO areas
2. **Common Names** - Fetch from GBIF or manual mapping
3. **Images** - Integrate with image APIs or use placeholder
4. **Size Data** - Fetch from additional sources or manual curation
5. **Batch Expansion** - Add more cephalopod species beyond initial target list

---

## Files Created

1. ✅ `src/services/sealife/worms-client.ts` - WoRMS API client
2. ✅ `src/functions/sync/sync-sealife.ts` - Sync function
3. ✅ `src/types/fish.ts` - Updated with `species_type` field
4. ✅ `serverless.yml` - Added `syncSeaLife` function
5. ✅ `scripts/WORMS_TRANSFORMATION_PLAN.md` - This document

---

## Next Steps

1. ✅ Create WoRMS client
2. ✅ Create sync function
3. ✅ Update type definitions
4. ⏳ Register Lambda function in serverless.yml
5. ⏳ Test sync function
6. ⏳ Update backend to include cephalopods
7. ⏳ Test end-to-end



