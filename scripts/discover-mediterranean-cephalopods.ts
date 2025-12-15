/**
 * Discover Mediterranean Cephalopod Species
 * 
 * This script helps discover common Mediterranean cephalopod species
 * by querying WoRMS API for various genera and families.
 * 
 * Usage:
 *   npm run discover-cephalopods
 */

import { WoRMSClient } from '../src/services/sealife/worms-client';

// Common Mediterranean cephalopod genera
const MEDITERRANEAN_GENERA = [
  // Octopuses
  'Octopus',
  'Eledone',
  'Callistoctopus',
  'Scaeurgus',
  
  // Squids
  'Loligo',
  'Alloteuthis',
  'Illex',
  'Todarodes',
  'Sepioteuthis',
  'Rossia',
  'Sepiola',
  
  // Cuttlefish
  'Sepia',
  'Rhombosepion',
];

// Common species to check
const COMMON_SPECIES = [
  // Octopuses
  'Octopus vulgaris',
  'Eledone moschata',
  'Octopus cyanea',
  'Pinnoctopus macropus',
  'Callistoctopus macropus',
  'Octopus salutii',
  'Scaeurgus unicirrhus',
  
  // Squids
  'Loligo vulgaris',
  'Loligo forbesii',
  'Alloteuthis subulata',
  'Alloteuthis media',
  'Illex coindetii',
  'Todarodes sagittatus',
  'Sepioteuthis sepioidea',
  'Rossia macrosoma',
  'Sepiola rondeletii',
  'Sepiola affinis',
  
  // Cuttlefish
  'Sepia officinalis',
  'Rhombosepion elegans',
  'Rhombosepion orbignyanum',
  'Sepia bertheloti',
  'Sepia hierredda',
  'Sepia pharaonis',
];

async function discoverSpecies() {
  console.log('🔍 Discovering Mediterranean Cephalopod Species');
  console.log('='.repeat(60));
  console.log();

  const client = new WoRMSClient();
  const foundSpecies: Array<{ name: string; status: string; aphiaId: number }> = [];
  const notFound: string[] = [];

  console.log(`Checking ${COMMON_SPECIES.length} common species...\n`);

  for (const speciesName of COMMON_SPECIES) {
    try {
      const species = await client.getSpecies(speciesName);
      
      if (species) {
        foundSpecies.push({
          name: species.scientificname,
          status: species.status,
          aphiaId: species.AphiaID,
        });
        
        const icon = species.status === 'accepted' ? '✅' : '⚠️';
        console.log(`${icon} ${species.scientificname} (${species.status})`);
        
        if (species.status !== 'accepted' && species.valid_name) {
          console.log(`   → Valid name: ${species.valid_name}`);
        }
      } else {
        notFound.push(speciesName);
        console.log(`❌ ${speciesName} - Not found`);
      }
      
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    } catch (error) {
      console.error(`❌ Error checking ${speciesName}:`, error instanceof Error ? error.message : String(error));
      notFound.push(speciesName);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('📊 Summary');
  console.log('='.repeat(60));
  
  const accepted = foundSpecies.filter(s => s.status === 'accepted');
  const superseded = foundSpecies.filter(s => s.status !== 'accepted');
  
  console.log(`\n✅ Accepted species: ${accepted.length}`);
  accepted.forEach(s => {
    console.log(`   - ${s.name} (AphiaID: ${s.aphiaId})`);
  });
  
  if (superseded.length > 0) {
    console.log(`\n⚠️  Superseded species: ${superseded.length}`);
    superseded.forEach(s => {
      console.log(`   - ${s.name}`);
    });
  }
  
  if (notFound.length > 0) {
    console.log(`\n❌ Not found: ${notFound.length}`);
    notFound.forEach(name => {
      console.log(`   - ${name}`);
    });
  }

  console.log(`\n💡 Recommendation: Add ${accepted.length} accepted species to TARGET_SPECIES`);
}

discoverSpecies().catch(console.error);



