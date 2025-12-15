/**
 * Check Which OpenAI Model is Configured
 * 
 * Verifies which model is being used in the enhancement code.
 * 
 * Usage:
 *   npx tsx scripts/check-model-config.ts
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

console.log('\n🔍 Checking OpenAI Model Configuration');
console.log('='.repeat(60));

// Check enhancement.ts (used by sync-sealife-local.ts)
const enhancementPath = resolve(process.cwd(), 'src/utils/enhancement.ts');
const enhanceFishDataPath = resolve(process.cwd(), 'scripts/enhance-fish-data.ts');

try {
  console.log('\n📄 Checking src/utils/enhancement.ts (used by sync-sealife-local):');
  const enhancementCode = readFileSync(enhancementPath, 'utf-8');
  const modelMatch = enhancementCode.match(/model:\s*openai\(['"]([^'"]+)['"]\)/);
  
  if (modelMatch) {
    const model = modelMatch[1];
    console.log(`   ✅ Model: ${model}`);
    
    // Check pricing
    if (model === 'gpt-4o-mini') {
      console.log(`   💰 Pricing: $0.15/$0.60 per 1M tokens (input/output)`);
      console.log(`   ✅ Cost-effective model`);
    } else if (model === 'gpt-4' || model.startsWith('gpt-4-')) {
      console.log(`   ⚠️  Pricing: $30/$60 per 1M tokens (input/output)`);
      console.log(`   ❌ EXPENSIVE! ~20x more than gpt-4o-mini`);
      console.log(`   💡 Consider switching to gpt-4o-mini`);
    } else {
      console.log(`   ⚠️  Unknown model - check OpenAI pricing`);
    }
  } else {
    console.log(`   ❌ Could not find model configuration`);
  }
} catch (error) {
  console.error(`   ❌ Error reading file: ${error instanceof Error ? error.message : String(error)}`);
}

try {
  console.log('\n📄 Checking scripts/enhance-fish-data.ts:');
  const enhanceFishCode = readFileSync(enhanceFishDataPath, 'utf-8');
  const modelMatch = enhanceFishCode.match(/model:\s*openai\(['"]([^'"]+)['"]\)/);
  
  if (modelMatch) {
    const model = modelMatch[1];
    console.log(`   ✅ Model: ${model}`);
    
    if (model === 'gpt-4o-mini') {
      console.log(`   💰 Pricing: $0.15/$0.60 per 1M tokens`);
      console.log(`   ✅ Cost-effective model`);
    } else if (model === 'gpt-4' || model.startsWith('gpt-4-')) {
      console.log(`   ⚠️  Pricing: $30/$60 per 1M tokens`);
      console.log(`   ❌ EXPENSIVE! ~20x more than gpt-4o-mini`);
    }
  } else {
    console.log(`   ❌ Could not find model configuration`);
  }
} catch (error) {
  console.error(`   ❌ Error reading file: ${error instanceof Error ? error.message : String(error)}`);
}

console.log('\n💡 Model Comparison:');
console.log('-'.repeat(60));
console.log('gpt-4o-mini:');
console.log('  Input:  $0.15 per 1M tokens');
console.log('  Output: $0.60 per 1M tokens');
console.log('  Cost for 700 species: ~$0.99');
console.log('');
console.log('gpt-4:');
console.log('  Input:  $30.00 per 1M tokens (200x more!)');
console.log('  Output: $60.00 per 1M tokens (100x more!)');
console.log('  Cost for 700 species: ~$20-30');
console.log('');
console.log('gpt-4-turbo:');
console.log('  Input:  $10.00 per 1M tokens');
console.log('  Output: $30.00 per 1M tokens');
console.log('  Cost for 700 species: ~$7-10');

console.log('\n📊 To Verify Actual Usage:');
console.log('-'.repeat(60));
console.log('1. Go to: https://platform.openai.com/usage');
console.log('2. Check which model was actually used');
console.log('3. Compare with expected costs above');



