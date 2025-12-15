/**
 * Verify OpenAI Costs
 * 
 * Helps you verify what the actual cost should be and compare with OpenAI dashboard.
 * 
 * Usage:
 *   npx tsx scripts/verify-openai-costs.ts [--species=700]
 */

const SPECIES_COUNT = parseInt(
  process.argv.find(arg => arg.startsWith('--species='))?.split('=')[1] || '700',
  10
);

console.log('\n💰 OpenAI Cost Verification');
console.log('='.repeat(60));
console.log(`Species count: ${SPECIES_COUNT}`);
console.log('='.repeat(60));

// Pricing for gpt-4o-mini (as of 2024)
const INPUT_COST_PER_1M = 0.15;
const OUTPUT_COST_PER_1M = 0.60;

// Token estimates
const AVG_INPUT_TOKENS = 550;  // System + prompt
const MAX_OUTPUT_TOKENS = 2000; // maxOutputTokens setting
const AVG_OUTPUT_TOKENS = 1500; // Realistic average (not always max)

console.log('\n📊 Cost Calculation:');
console.log('-'.repeat(60));

// Best case (no retries, average output)
const bestCase = {
  requests: SPECIES_COUNT,
  inputTokens: SPECIES_COUNT * AVG_INPUT_TOKENS,
  outputTokens: SPECIES_COUNT * AVG_OUTPUT_TOKENS,
};

bestCase.inputCost = (bestCase.inputTokens / 1_000_000) * INPUT_COST_PER_1M;
bestCase.outputCost = (bestCase.outputTokens / 1_000_000) * OUTPUT_COST_PER_1M;
bestCase.total = bestCase.inputCost + bestCase.outputCost;

console.log('\n✅ Best Case (no retries, avg output):');
console.log(`   Requests: ${bestCase.requests}`);
console.log(`   Input:  ${bestCase.inputTokens.toLocaleString()} tokens = $${bestCase.inputCost.toFixed(4)}`);
console.log(`   Output: ${bestCase.outputTokens.toLocaleString()} tokens = $${bestCase.outputCost.toFixed(4)}`);
console.log(`   Total:  $${bestCase.total.toFixed(4)}`);

// Realistic (10% retries, max output)
const realistic = {
  requests: Math.ceil(SPECIES_COUNT * 1.1),
  inputTokens: Math.ceil(SPECIES_COUNT * 1.1) * AVG_INPUT_TOKENS,
  outputTokens: Math.ceil(SPECIES_COUNT * 1.1) * MAX_OUTPUT_TOKENS,
};

realistic.inputCost = (realistic.inputTokens / 1_000_000) * INPUT_COST_PER_1M;
realistic.outputCost = (realistic.outputTokens / 1_000_000) * OUTPUT_COST_PER_1M;
realistic.total = realistic.inputCost + realistic.outputCost;

console.log('\n⚠️  Realistic (10% retries, max output):');
console.log(`   Requests: ${realistic.requests}`);
console.log(`   Input:  ${realistic.inputTokens.toLocaleString()} tokens = $${realistic.inputCost.toFixed(4)}`);
console.log(`   Output: ${realistic.outputTokens.toLocaleString()} tokens = $${realistic.outputCost.toFixed(4)}`);
console.log(`   Total:  $${realistic.total.toFixed(4)}`);

// Worst case (20% retries, max output)
const worstCase = {
  requests: Math.ceil(SPECIES_COUNT * 1.2),
  inputTokens: Math.ceil(SPECIES_COUNT * 1.2) * AVG_INPUT_TOKENS,
  outputTokens: Math.ceil(SPECIES_COUNT * 1.2) * MAX_OUTPUT_TOKENS,
};

worstCase.inputCost = (worstCase.inputTokens / 1_000_000) * INPUT_COST_PER_1M;
worstCase.outputCost = (worstCase.outputTokens / 1_000_000) * OUTPUT_COST_PER_1M;
worstCase.total = worstCase.inputCost + worstCase.outputCost;

console.log('\n❌ Worst Case (20% retries, max output):');
console.log(`   Requests: ${worstCase.requests}`);
console.log(`   Input:  ${worstCase.inputTokens.toLocaleString()} tokens = $${worstCase.inputCost.toFixed(4)}`);
console.log(`   Output: ${worstCase.outputTokens.toLocaleString()} tokens = $${worstCase.outputCost.toFixed(4)}`);
console.log(`   Total:  $${worstCase.total.toFixed(4)}`);

console.log('\n💡 Expected Range:');
console.log(`   Minimum: $${bestCase.total.toFixed(2)}`);
console.log(`   Maximum: $${worstCase.total.toFixed(2)}`);
console.log(`   Most likely: $${realistic.total.toFixed(2)}`);

console.log('\n🔍 If Your Cost Was Higher:');
console.log('-'.repeat(60));
console.log('Possible reasons:');
console.log('1. Higher retry rate (quota errors, network issues)');
console.log('   → Check OpenAI dashboard for actual request count');
console.log('2. Larger output tokens (longer descriptions)');
console.log('   → Check token usage breakdown in dashboard');
console.log('3. Wrong model used (gpt-4 instead of gpt-4o-mini)');
console.log('   → GPT-4 costs 20x more! ($30/$60 vs $0.15/$0.60 per 1M)');
console.log('4. Multiple runs/attempts');
console.log('   → Check if script was run multiple times');
console.log('5. Other API calls (not just enhancement)');
console.log('   → Check all OpenAI usage, not just enhancement');

console.log('\n📊 How to Check Actual Costs:');
console.log('-'.repeat(60));
console.log('1. Go to: https://platform.openai.com/usage');
console.log('2. Select the date range when you ran the script');
console.log('3. Filter by model: gpt-4o-mini');
console.log('4. Check:');
console.log('   - Total requests');
console.log('   - Input tokens used');
console.log('   - Output tokens used');
console.log('   - Total cost');
console.log('5. Compare with expected values above');

console.log('\n⚠️  Important:');
console.log('   - Make sure you\'re using gpt-4o-mini (not gpt-4)');
console.log('   - GPT-4 costs ~20x more!');
console.log('   - Check for multiple runs/attempts');

console.log('\n✅ Cost Tracking:');
console.log('   The script now logs token usage for each enhancement');
console.log('   Look for: "💰 Tokens: X in + Y out = $Z"');



