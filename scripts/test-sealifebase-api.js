/**
 * Test script to check SeaLifeBase data availability via FishBase API
 * Run: node scripts/test-sealifebase-api.js
 */

const https = require('https');

const FISHBASE_API_BASE = 'https://fishbase.ropensci.org';
const WORMS_API_BASE = 'https://www.marinespecies.org/rest';
const GBIF_API_BASE = 'https://api.gbif.org/v1';

async function makeRequest(url, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    });
    
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

async function testFishBaseSeaLifeBase() {
  console.log('🔍 Testing FishBase API SeaLifeBase endpoint...\n');
  
  try {
    // Test 1: Get octopus species
    console.log('1. Testing: Octopus species');
    const octopusUrl = `${FISHBASE_API_BASE}/sealifebase/species?genus=Octopus&limit=5`;
    console.log(`   URL: ${octopusUrl}`);
    const octopusData = await makeRequest(octopusUrl);
    console.log(`   ✅ Response received`);
    console.log(`   Results: ${Array.isArray(octopusData) ? octopusData.length : 'N/A'} species`);
    if (Array.isArray(octopusData) && octopusData.length > 0) {
      console.log(`   Example: ${octopusData[0].Genus} ${octopusData[0].Species}`);
    }
    console.log();

    // Test 2: Get squid species (Loligo)
    console.log('2. Testing: Squid species (Loligo)');
    const squidUrl = `${FISHBASE_API_BASE}/sealifebase/species?genus=Loligo&limit=5`;
    console.log(`   URL: ${squidUrl}`);
    const squidData = await makeRequest(squidUrl);
    console.log(`   ✅ Response received`);
    console.log(`   Results: ${Array.isArray(squidData) ? squidData.length : 'N/A'} species`);
    if (Array.isArray(squidData) && squidData.length > 0) {
      console.log(`   Example: ${squidData[0].Genus} ${squidData[0].Species}`);
    }
    console.log();

    // Test 3: Get cuttlefish (Sepia)
    console.log('3. Testing: Cuttlefish species (Sepia)');
    const cuttlefishUrl = `${FISHBASE_API_BASE}/sealifebase/species?genus=Sepia&limit=5`;
    console.log(`   URL: ${cuttlefishUrl}`);
    const cuttlefishData = await makeRequest(cuttlefishUrl);
    console.log(`   ✅ Response received`);
    console.log(`   Results: ${Array.isArray(cuttlefishData) ? cuttlefishData.length : 'N/A'} species`);
    if (Array.isArray(cuttlefishData) && cuttlefishData.length > 0) {
      console.log(`   Example: ${cuttlefishData[0].Genus} ${cuttlefishData[0].Species}`);
    }
    console.log();

    return {
      success: true,
      octopus: Array.isArray(octopusData) ? octopusData.length : 0,
      squid: Array.isArray(squidData) ? squidData.length : 0,
      cuttlefish: Array.isArray(cuttlefishData) ? cuttlefishData.length : 0,
    };
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function testWoRMS() {
  console.log('🔍 Testing WoRMS API...\n');
  
  try {
    // Get Cephalopoda taxon ID (11707 - correct ID)
    console.log('1. Testing: Cephalopoda children (taxon ID 11707)');
    const wormsUrl = `${WORMS_API_BASE}/AphiaChildrenByAphiaID/11707`;
    console.log(`   URL: ${wormsUrl}`);
    const wormsData = await makeRequest(wormsUrl);
    console.log(`   ✅ Response received`);
    console.log(`   Results: ${Array.isArray(wormsData) ? wormsData.length : 'N/A'} taxa`);
    if (Array.isArray(wormsData) && wormsData.length > 0) {
      const cephalopodExample = wormsData.find(t => t.class === 'Cephalopoda');
      if (cephalopodExample) {
        console.log(`   Example: ${cephalopodExample.scientificname} (${cephalopodExample.AphiaID}) - ${cephalopodExample.rank}`);
      } else {
        console.log(`   Example: ${wormsData[0].scientificname} (${wormsData[0].AphiaID})`);
      }
    }
    console.log();

    // Test specific species
    console.log('2. Testing: Octopus vulgaris');
    const octopusUrl = `${WORMS_API_BASE}/AphiaRecordsByName/Octopus%20vulgaris?like=false`;
    const octopusData = await makeRequest(octopusUrl);
    if (Array.isArray(octopusData) && octopusData.length > 0) {
      const octopus = octopusData[0];
      console.log(`   ✅ Found: ${octopus.scientificname}`);
      console.log(`   Class: ${octopus.class}, Order: ${octopus.order}, Family: ${octopus.family}`);
    }
    console.log();

    return { success: true, taxa: Array.isArray(wormsData) ? wormsData.length : 0 };
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function testGBIF() {
  console.log('🔍 Testing GBIF API...\n');
  
  try {
    // Search for Cephalopoda
    console.log('1. Testing: Cephalopoda species search');
    const gbifUrl = `${GBIF_API_BASE}/species/search?q=Cephalopoda&limit=10`;
    console.log(`   URL: ${gbifUrl}`);
    const gbifData = await makeRequest(gbifUrl);
    console.log(`   ✅ Response received`);
    if (gbifData.results) {
      console.log(`   Results: ${gbifData.count || gbifData.results.length} species`);
      if (gbifData.results.length > 0) {
        console.log(`   Example: ${gbifData.results[0].scientificName} (${gbifData.results[0].key})`);
      }
    }
    console.log();

    return { success: true, count: gbifData.count || 0 };
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('SeaLifeBase Data Source Testing');
  console.log('='.repeat(60));
  console.log();

  const results = {
    fishbase: null,
    worms: null,
    gbif: null,
  };

  // Test FishBase API
  results.fishbase = await testFishBaseSeaLifeBase();
  console.log();

  // Test WoRMS
  results.worms = await testWoRMS();
  console.log();

  // Test GBIF
  results.gbif = await testGBIF();
  console.log();

  // Summary
  console.log('='.repeat(60));
  console.log('📊 Summary');
  console.log('='.repeat(60));
  console.log();

  if (results.fishbase?.success) {
    console.log('✅ FishBase API (SeaLifeBase):');
    console.log(`   - Octopus: ${results.fishbase.octopus} species`);
    console.log(`   - Squid (Loligo): ${results.fishbase.squid} species`);
    console.log(`   - Cuttlefish (Sepia): ${results.fishbase.cuttlefish} species`);
    console.log('   → RECOMMENDED: Same structure as FishBase, easy integration');
  } else {
    console.log('❌ FishBase API (SeaLifeBase): Failed');
  }

  console.log();

  if (results.worms?.success) {
    console.log('✅ WoRMS API:');
    console.log(`   - Cephalopoda taxa: ${results.worms.taxa}`);
    console.log('   → GOOD OPTION: Authoritative marine species database');
  } else {
    console.log('❌ WoRMS API: Failed');
  }

  console.log();

  if (results.gbif?.success) {
    console.log('✅ GBIF API:');
    console.log(`   - Cephalopoda species: ${results.gbif.count}`);
    console.log('   → GOOD OPTION: Large biodiversity database');
  } else {
    console.log('❌ GBIF API: Failed');
  }

  console.log();
}

main().catch(console.error);

