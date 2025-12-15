/**
 * Check OpenAI API Usage
 * 
 * This script helps you check what OpenAI API calls were made.
 * Note: OpenAI doesn't provide an API to retrieve past prompts/responses,
 * but you can check usage in the OpenAI dashboard.
 * 
 * Usage:
 *   npx tsx scripts/check-openai-usage.ts
 */

import { createOpenAI } from '@ai-sdk/openai';

async function checkOpenAIConnection() {
  console.log('\n🔍 Checking OpenAI API Connection');
  console.log('='.repeat(60));
  
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log('❌ OPENAI_API_KEY not found in environment');
    console.log('\n💡 To check your OpenAI usage:');
    console.log('   1. Go to: https://platform.openai.com/usage');
    console.log('   2. Login to your OpenAI account');
    console.log('   3. View usage statistics and billing');
    return;
  }

  console.log('✅ OPENAI_API_KEY found');
  console.log(`   Key preview: ${apiKey.substring(0, 7)}...${apiKey.substring(apiKey.length - 4)}`);
  
  console.log('\n📊 How to Check Past API Calls:');
  console.log('='.repeat(60));
  console.log('\n1. OpenAI Dashboard (Usage Statistics):');
  console.log('   URL: https://platform.openai.com/usage');
  console.log('   Shows: Token usage, costs, request counts');
  console.log('   Does NOT show: Actual prompts/responses');
  
  console.log('\n2. OpenAI Audit Logs (Organization Only):');
  console.log('   URL: https://platform.openai.com/docs/api-reference/audit-logs');
  console.log('   Requires: Organization account, audit logging enabled');
  console.log('   Shows: API requests, but limited content');
  
  console.log('\n3. Terminal/Log Files:');
  console.log('   If you saved terminal output, you can extract species names');
  console.log('   Run: cat your-log.txt | npm run extract-checkpoint');
  
  console.log('\n⚠️  Important Limitations:');
  console.log('   - OpenAI does NOT provide an API to retrieve past prompts/responses');
  console.log('   - Each API call is independent - no conversation history');
  console.log('   - Enhanced data is lost if not saved locally or to DynamoDB');
  
  console.log('\n✅ Solution: Checkpoint System');
  console.log('   - Saves enhanced data immediately after OpenAI call');
  console.log('   - Survives crashes and script failures');
  console.log('   - Can restore enhanced data without re-calling OpenAI');
  
  console.log('\n💡 Recommendation:');
  console.log('   - Check OpenAI dashboard for usage stats');
  console.log('   - Use checkpoint system going forward');
  console.log('   - Extract species names from logs if available');
  console.log('   - Accept that past enhanced data is lost (cannot recover)');
}

checkOpenAIConnection();

