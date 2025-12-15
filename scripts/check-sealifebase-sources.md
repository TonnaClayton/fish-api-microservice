# SeaLifeBase Data Source Investigation

## Problem
SeaLifeBase website is down, but we need cephalopod data (octopus, squid, cuttlefish).

## Alternative Data Sources Found

### Option 1: FishBase API (via rOpenSci) ✅ RECOMMENDED
**URL:** `https://fishbase.ropensci.org/sealifebase`

The FishBase API can access SeaLifeBase data by appending `/sealifebase` to the base URL.

**Example:**
```bash
# Get octopus species
curl "https://fishbase.ropensci.org/sealifebase/species?genus=Octopus"

# Search for cephalopods
curl "https://fishbase.ropensci.org/sealifebase/species?class=Cephalopoda"
```

**Pros:**
- Same structure as FishBase (easy integration)
- Free API access
- Comprehensive data (85,000+ species)
- Already familiar with FishBase structure

**Cons:**
- Requires API integration (not bulk download)
- Rate limits may apply
- Need to build sync script

**Documentation:** https://fishbaseapi.readme.io/reference/fishbase-vs-sealifebase

---

### Option 2: WoRMS (World Register of Marine Species) ✅ GOOD OPTION
**URL:** `https://www.marinespecies.org/`

**API:** REST API available at `https://www.marinespecies.org/rest/`

**Example:**
```bash
# Search for cephalopods
curl "https://www.marinespecies.org/rest/AphiaRecordsByName/Octopus?like=true&marine_only=true"

# Get by taxon ID (Cephalopoda = 1137)
curl "https://www.marinespecies.org/rest/AphiaChildrenByAphiaID/1137"
```

**Pros:**
- Authoritative marine species database
- Free API access
- Comprehensive coverage
- Good for Mediterranean species

**Cons:**
- Different API structure than FishBase
- May need data transformation
- Less ecological data than SeaLifeBase

**Documentation:** https://www.marinespecies.org/rest/

---

### Option 3: GBIF (Global Biodiversity Information Facility) ✅ GOOD OPTION
**URL:** `https://www.gbif.org/`

**API:** `https://api.gbif.org/v1/`

**Example:**
```bash
# Search for Cephalopoda
curl "https://api.gbif.org/v1/species/search?q=Cephalopoda&limit=100"

# Get occurrence data for Mediterranean
curl "https://api.gbif.org/v1/occurrence/search?taxonKey=1137&geometry=POLYGON((...)&limit=100"
```

**Pros:**
- Massive biodiversity database
- Free API access
- Includes occurrence/geographic data
- Good for distribution data

**Cons:**
- Very large dataset (may be overwhelming)
- Different structure than FishBase
- More focused on occurrences than species info

**Documentation:** https://www.gbif.org/developer/summary

---

### Option 4: Hugging Face Datasets ❌ NOT AVAILABLE
**Status:** No SeaLifeBase dataset found on Hugging Face

**Found related datasets:**
- `gtsaidata/Oceanic-Life-Dataset` - Images only (7,990 images)
- `lombardata/seatizen_atlas_image_dataset` - Images only (14,492 images)

**Conclusion:** No structured species data available on Hugging Face for cephalopods.

---

## Recommended Approach

### Phase 1: Quick Test - FishBase API
1. Test FishBase API `/sealifebase` endpoint
2. Verify data structure and completeness
3. Check rate limits and API stability

### Phase 2: Integration Options

**Option A: FishBase API Integration (Recommended)**
- Build sync script similar to existing FishBase sync
- Use `/sealifebase` endpoint
- Store in separate DynamoDB table: `sealife-species-{stage}`
- Update backend to query both tables

**Option B: WoRMS Integration**
- Use WoRMS REST API
- Transform data to match existing schema
- Store in unified or separate table

**Option C: Hybrid Approach**
- Use FishBase API for SeaLifeBase data
- Supplement with WoRMS for missing species
- Use GBIF for occurrence/distribution data

---

## Next Steps

1. ✅ Test FishBase API `/sealifebase` endpoint
2. ⏳ Compare data quality with WoRMS
3. ⏳ Design integration architecture
4. ⏳ Build sync script
5. ⏳ Update backend to include cephalopods

---

## Test Scripts Needed

1. **Test FishBase API:**
   ```bash
   # Test octopus species
   curl "https://fishbase.ropensci.org/sealifebase/species?genus=Octopus&limit=10"
   ```

2. **Test WoRMS API:**
   ```bash
   # Get Cephalopoda children
   curl "https://www.marinespecies.org/rest/AphiaChildrenByAphiaID/1137"
   ```

3. **Test GBIF API:**
   ```bash
   # Search for cephalopods
   curl "https://api.gbif.org/v1/species/search?q=Cephalopoda&limit=10"
   ```



