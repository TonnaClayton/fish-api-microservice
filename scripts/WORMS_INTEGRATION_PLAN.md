# WoRMS Integration Plan for Cephalopods

## Overview
Integrate WoRMS (World Register of Marine Species) API to add cephalopod data to the system.

## API Details

**Base URL:** `https://www.marinespecies.org/rest/`

**Key Endpoints:**
- `AphiaRecordsByName/{name}` - Get species by scientific name
- `AphiaChildrenByAphiaID/{id}` - Get children taxa (Cephalopoda = 1137)
- `AphiaRecordsByMatchNames` - Batch lookup
- `AphiaDistributionsByAphiaID/{id}` - Get distribution data

## Test Results

✅ **Successfully tested:**
- Octopus vulgaris: Full taxonomic data retrieved
- Cephalopoda class: 17 taxa found
- API is fast and reliable

## Implementation Steps

### 1. Create WoRMS API Client
**File:** `src/services/sealife/worms-client.ts`

```typescript
export interface WoRMSSpecies {
  AphiaID: number;
  scientificname: string;
  authority: string;
  status: string;
  rank: string;
  kingdom: string;
  phylum: string;
  class: string;
  order: string;
  family: string;
  genus: string;
  isMarine: number;
  // ... more fields
}

export class WoRMSClient {
  private baseUrl = 'https://www.marinespecies.org/rest';
  
  async getSpecies(scientificName: string): Promise<WoRMSSpecies | null> {
    // Implementation
  }
  
  async getCephalopods(limit?: number): Promise<WoRMSSpecies[]> {
    // Get all cephalopod species
  }
  
  async getDistribution(aphiaId: number): Promise<any> {
    // Get geographic distribution
  }
}
```

### 2. Create Sync Script
**File:** `scripts/sync-sealife.ts`

- Query WoRMS for common Mediterranean cephalopods
- Transform to match existing schema
- Load into DynamoDB

**Target Species:**
- Octopus vulgaris (Common octopus)
- Loligo vulgaris (European squid)
- Sepia officinalis (Common cuttlefish)
- Eledone moschata (Musky octopus)
- Illex coindetii (Broadtail shortfin squid)
- Todarodes sagittatus (European flying squid)
- Sepioteuthis sepioidea (Caribbean reef squid)

### 3. DynamoDB Schema

**Option A: Separate Table** (Recommended)
- Table: `sealife-species-{stage}`
- Same structure as `fish-species-{stage}`
- Add `species_type: 'cephalopod'` field

**Option B: Unified Table**
- Add `species_type: 'fish' | 'cephalopod'` to existing table
- Requires migration

### 4. Update Backend

**File:** `lishka-backend/src/routers/fish.ts`

- Update stream endpoints to query both tables
- Add filter for `species_type` or query both tables
- Merge results before streaming

### 5. Update Frontend

- Handle cephalopod species in fish cards
- Update image loading (may need different image source)
- Update navigation/slugs

## Example API Calls

```bash
# Get Octopus vulgaris
curl "https://www.marinespecies.org/rest/AphiaRecordsByName/Octopus%20vulgaris?like=false"

# Get all Cephalopoda
curl "https://www.marinespecies.org/rest/AphiaChildrenByAphiaID/1137"

# Get distribution for a species
curl "https://www.marinespecies.org/rest/AphiaDistributionsByAphiaID/140605"
```

## Next Steps

1. ✅ Test WoRMS API (completed)
2. ⏳ Create WoRMS client
3. ⏳ Build sync script
4. ⏳ Create DynamoDB table
5. ⏳ Update backend stream endpoints
6. ⏳ Update frontend
7. ⏳ Test end-to-end



