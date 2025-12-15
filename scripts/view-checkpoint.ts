/**
 * View Checkpoint File
 * 
 * Shows which species are tracked in the checkpoint file
 * (species that were enhanced but may not have been saved to DynamoDB)
 * 
 * Usage:
 *   npx tsx scripts/view-checkpoint.ts [--stage=prod]
 */

import { resolve } from 'path';
import { existsSync, readFileSync } from 'fs';

const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';
const CHECKPOINT_DIR = resolve(process.cwd(), '.checkpoints');
const CHECKPOINT_FILE = resolve(CHECKPOINT_DIR, `enhanced-cephalopods-${STAGE}.json`);

interface Checkpoint {
  enhanced: string[];
  timestamp: string;
  count?: number;
}

function viewCheckpoint() {
  console.log('\n📂 Cephalopod Enhancement Checkpoint');
  console.log('='.repeat(60));
  console.log(`Stage: ${STAGE}`);
  console.log(`File: ${CHECKPOINT_FILE}`);
  console.log('='.repeat(60));

  if (!existsSync(CHECKPOINT_FILE)) {
    console.log('\n⚠️  Checkpoint file not found');
    console.log('   This means no species have been enhanced yet, or checkpoint was cleared.');
    return;
  }

  try {
    const data = readFileSync(CHECKPOINT_FILE, 'utf-8');
    const checkpoint: Checkpoint = JSON.parse(data);

    console.log(`\n📊 Checkpoint Summary:`);
    console.log(`   Total species: ${checkpoint.enhanced.length}`);
    console.log(`   Created: ${checkpoint.timestamp}`);
    if (checkpoint.count) {
      console.log(`   Count: ${checkpoint.count}`);
    }

    if (checkpoint.enhanced.length === 0) {
      console.log('\n⚠️  Checkpoint file exists but is empty');
      return;
    }

    // Sort alphabetically
    const sorted = [...checkpoint.enhanced].sort();

    console.log(`\n📋 Enhanced Species List (${sorted.length}):`);
    console.log('-'.repeat(60));

    const showAll = sorted.length <= 50 || process.argv.includes('--all');
    
    if (showAll) {
      sorted.forEach((species, index) => {
        console.log(`${(index + 1).toString().padStart(4)}. ${species}`);
      });
    } else {
      // Show first 50 and last 10
      sorted.slice(0, 50).forEach((species, index) => {
        console.log(`${(index + 1).toString().padStart(4)}. ${species}`);
      });
      console.log(`\n   ... (${sorted.length - 60} more species) ...\n`);
      sorted.slice(-10).forEach((species, index) => {
        const actualIndex = sorted.length - 10 + index + 1;
        console.log(`${actualIndex.toString().padStart(4)}. ${species}`);
      });
    }

    console.log(`\n💡 Tip: These species will be skipped on next sync run`);
    console.log(`   (even if they're not in DynamoDB yet)`);

  } catch (error) {
    console.error('\n❌ Error reading checkpoint file:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

viewCheckpoint();

