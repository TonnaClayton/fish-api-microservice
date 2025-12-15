/**
 * Extract Checkpoint from Script Output Logs
 * 
 * Parses the sync script output to extract which species were successfully enhanced
 * and creates a checkpoint file. Useful if the script crashed but you have the logs.
 * 
 * Usage:
 *   npx tsx scripts/extract-checkpoint-from-logs.ts < logfile.txt [--stage=prod]
 *   OR
 *   cat logfile.txt | npx tsx scripts/extract-checkpoint-from-logs.ts [--stage=prod]
 */

import { resolve } from 'path';
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'fs';
import * as readline from 'readline';

const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';
const CHECKPOINT_DIR = resolve(process.cwd(), '.checkpoints');
const CHECKPOINT_FILE = resolve(CHECKPOINT_DIR, `enhanced-cephalopods-${STAGE}.json`);

async function extractFromLogs() {
  console.log('\n🔍 Extracting Enhanced Species from Logs');
  console.log('='.repeat(60));
  console.log(`Stage: ${STAGE}`);
  console.log(`Output checkpoint: ${CHECKPOINT_FILE}`);
  console.log('='.repeat(60));
  console.log('\n📥 Reading from stdin...\n');

  const enhancedSpecies = new Set<string>();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  // Pattern: "   ✅ Enhanced: Species Name"
  const enhancedPattern = /✅\s+Enhanced:\s+(.+?)(?:\s+\(|$)/;
  
  // Also look for: "   ✅ Enhanced: Species Name (X saved to DB)"
  const enhancedWithCountPattern = /✅\s+Enhanced:\s+([^(]+?)(?:\s+\(|$)/;

  for await (const line of rl) {
    // Check for enhanced species
    const match = line.match(enhancedPattern) || line.match(enhancedWithCountPattern);
    if (match) {
      const speciesName = match[1].trim();
      enhancedSpecies.add(speciesName);
      process.stdout.write(`\r   Found: ${enhancedSpecies.size} enhanced species...`);
    }
  }

  console.log(`\n\n📊 Extracted ${enhancedSpecies.size} enhanced species from logs`);

  if (enhancedSpecies.size === 0) {
    console.log('\n⚠️  No enhanced species found in logs');
    console.log('   Make sure the log contains lines like: "✅ Enhanced: Species Name"');
    return;
  }

  // Load existing checkpoint if it exists
  let existingCheckpoint: Set<string> = new Set();
  if (existsSync(CHECKPOINT_FILE)) {
    try {
      const data = readFileSync(CHECKPOINT_FILE, 'utf-8');
      const checkpoint = JSON.parse(data) as { enhanced: string[] };
      existingCheckpoint = new Set(checkpoint.enhanced);
      console.log(`   Found ${existingCheckpoint.size} species in existing checkpoint`);
    } catch (error) {
      console.warn(`   ⚠️  Could not load existing checkpoint: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Merge with existing checkpoint
  const allEnhanced = new Set([...existingCheckpoint, ...enhancedSpecies]);
  const newCount = enhancedSpecies.size - Array.from(enhancedSpecies).filter(s => existingCheckpoint.has(s)).length;

  // Save checkpoint
  try {
    if (!existsSync(CHECKPOINT_DIR)) {
      mkdirSync(CHECKPOINT_DIR, { recursive: true });
    }

    const checkpoint = {
      enhanced: Array.from(allEnhanced).sort(),
      timestamp: new Date().toISOString(),
      count: allEnhanced.size,
      extracted_from_logs: true,
      new_species_added: newCount
    };

    writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2), 'utf-8');
    
    console.log(`\n✅ Saved checkpoint:`);
    console.log(`   Total species: ${allEnhanced.size}`);
    console.log(`   New species added: ${newCount}`);
    console.log(`   File: ${CHECKPOINT_FILE}`);
    
    if (newCount > 0) {
      console.log(`\n💡 These ${newCount} new species will be skipped on next sync run`);
    }
  } catch (error) {
    console.error(`\n❌ Error saving checkpoint: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

extractFromLogs();

