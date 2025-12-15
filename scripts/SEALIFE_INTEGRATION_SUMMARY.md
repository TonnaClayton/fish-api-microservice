# SeaLife (Cephalopod) Integration Summary

## ✅ Approach: Unified Table Structure

**Decision:** Transform WoRMS API data to match existing `FishSpecies` schema and store in the **same DynamoDB table**.

### Why This Approach?

1. ✅ **Minimal Backend Changes** - Same data structure means existing queries work
2. ✅ **Unified API** - Frontend doesn't need special handling for cephalopods
3. ✅ **Easy Filtering** - Can filter by `species_type` or `class === 'Cephalopoda'`
4. ✅ **Reuse Existing Code** - Same indexes, same query patterns, same validation
5. ✅ **Consistent Experience** - Users see fish and cephalopods seamlessly together

---

## Implementation

### Files Created

1. **`src/services/sealife/worms-client.ts`**
   - WoRMS API client
   - Methods: `getSpecies()`, `getSpeciesBatch()`, `getDistribution()`
   - Handles rate limiting and errors

2. **`src/functions/sync/sync-sealife.ts`**
   - Lambda function to sync cephalopods
   - Fetches from WoRMS API
   - Transforms to `FishSpecies` format
   - Loads into DynamoDB

3. **`src/types/fish.ts`** (updated)
   - Added `species_type?: 'fish' | 'cephalopod'` field

4. **`serverless.yml`** (updated)
   - Added `syncSeaLife` Lambda function

### Data Transformation

**WoRMS → FishSpecies Mapping:**
- `scientificname` → `scientific_name`
- `AphiaID` → `spec_code` (offset: `1000000 + AphiaID`)
- `class` → `class` (should be "Cephalopoda")
- `isMarine` + `isBrackish` → `water_type` logic
- `url` → `fishbase_url` (WoRMS URL)
- Add `species_type: 'cephalopod'`

**Fields Not Available:**
- Size data (max_length_cm, max_weight_kg) - Can be enhanced later
- Images - WoRMS doesn't provide images directly
- Distribution (countries/FAO) - Can be enhanced with distribution API

---

## Usage

### Sync Cephalopods

```bash
# Deploy the function first
cd fish-api-microservice
npm run deploy:dev

# Run sync
serverless invoke --function syncSeaLife --stage dev
```

### Verify Data

```bash
# Check DynamoDB for cephalopods
aws dynamodb scan \
  --table-name fish-api-microservice-species-dev \
  --filter-expression "class = :class" \
  --expression-attribute-values '{":class":{"S":"Cephalopoda"}}' \
  --region eu-central-1
```

---

## Target Species (Initial)

The sync function targets common Mediterranean cephalopods:
- Octopus vulgaris (Common octopus)
- Loligo vulgaris (European squid)
- Sepia officinalis (Common cuttlefish)
- Eledone moschata (Musky octopus)
- Illex coindetii (Broadtail shortfin squid)
- Todarodes sagittatus (European flying squid)
- Sepioteuthis sepioidea (Caribbean reef squid)
- And more...

---

## Next Steps

### Backend Updates Needed

**File:** `lishka-backend/src/routers/fish.ts`

Update stream endpoints to include cephalopods:

```typescript
// Option 1: Include both fish and cephalopods
const allSpecies = await queryBothFishAndCephalopods(...);

// Option 2: Filter by species_type
const species = await querySpecies({ 
  species_type: ['fish', 'cephalopod'],
  location: 'Mediterranean'
});
```

### Frontend Updates

No changes needed! The frontend already handles `FishSpecies` objects, so cephalopods will work automatically.

---

## Benefits Summary

✅ **Same table** - No separate infrastructure needed  
✅ **Same schema** - Reuse existing types and validation  
✅ **Same queries** - Backend can query both together  
✅ **Same API** - Frontend works without changes  
✅ **Easy filtering** - Can include/exclude by `species_type`  
✅ **Future-proof** - Easy to add more non-fish species later  

---

## Future Enhancements

1. **Distribution Data** - Parse WoRMS distribution API to populate countries/FAO areas
2. **Common Names** - Fetch from GBIF or manual mapping
3. **Images** - Integrate with image APIs
4. **Size Data** - Fetch from additional sources
5. **More Species** - Expand beyond initial target list

---

## Testing

```bash
# Test WoRMS client locally
cd fish-api-microservice
node -e "const { WoRMSClient } = require('./src/services/sealife/worms-client.ts'); const client = new WoRMSClient(); client.getSpecies('Octopus vulgaris').then(console.log);"

# Test sync function
serverless invoke --function syncSeaLife --stage dev --log
```

---

**Conclusion:** This unified approach is the best solution - it's simple, maintainable, and requires minimal changes to existing code while seamlessly adding cephalopod support.



