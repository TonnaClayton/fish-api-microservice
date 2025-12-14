/**
 * Shared Enhancement Utility
 * 
 * This utility provides enhancement functions that can be used by:
 * - sync-sealife.ts (to enhance cephalopods during sync)
 * - enhance-fish-data.ts (to enhance existing records)
 * 
 * This avoids duplicating enhancement logic and ensures consistency.
 */

import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { FishSpecies } from '../types/fish';

// Re-export types from enhance-fish-data.ts (we'll need to import them)
export interface CanonicalFishRecord {
  scientific_name: string;
  common_names: string[];
  water_type: 'marine' | 'freshwater' | 'brackish';
  taxonomy: {
    family: string | null;
    genus: string | null;
  };
  habitat_type: string[];
  depth_range_m: {
    min: number;
    max: number;
  } | null;
  angler_depth_notes: string | null;
  distribution_regions: string[];
  fao_areas: string[] | null;
  fishing_methods: string[];
  typical_size_cm: {
    common: number | null;
    max: number | null;
  };
  trophy_threshold_cm: number | null;
  diet: string[];
  risk_flags: {
    toxic_to_eat: boolean;
    toxic_to_handle: boolean;
    toxicity_types: string[];
  };
  description: string;
  toxicity_mechanism?: string | null;
  confidence: {
    depth_range_m: 'high' | 'medium' | 'low';
    distribution_regions: 'high' | 'medium' | 'low';
    fao_areas: 'high' | 'medium' | 'low';
    fishing_methods: 'high' | 'medium' | 'low';
    trophy_threshold_cm: 'high' | 'medium' | 'low';
    risk_flags: 'high' | 'medium' | 'low';
  };
  data_sources: Array<{
    source: 'FishBase' | 'WoRMS' | 'FAO ASFIS';
    reference_id: string;
    fields: string[];
  }>;
  image_filename: string;
  missing_fields: string[];
  needs_review: boolean;
  difficulty?: 'Easy' | 'Intermediate' | 'Hard' | 'Advanced' | 'Expert'; // Calculated difficulty rating
}

/**
 * Initialize OpenAI client (will be created lazily)
 */
let openaiClient: ReturnType<typeof createOpenAI> | null = null;

function getOpenAIClient() {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required for enhancement');
    }
    openaiClient = createOpenAI({ apiKey });
  }
  return openaiClient;
}

/**
 * Parse JSON from OpenAI response
 */
function parseJSONResponse(content: string): any | null {
  try {
    let jsonStr = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    
    const firstBrace = jsonStr.indexOf('{');
    const lastBrace = jsonStr.lastIndexOf('}');
    
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      throw new Error('No valid JSON object found in response');
    }
    
    jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
    jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');
    
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error(`JSON parsing error:`, error instanceof Error ? error.message : String(error));
    console.error(`Raw content preview:`, content.substring(0, 300));
    return null;
  }
}

/**
 * Create enhancement prompt (simplified version - full version in enhance-fish-data.ts)
 */
function createEnhancementPrompt(fish: FishSpecies): string {
  const isToxic = fish.is_toxic || false;
  const isCephalopod = fish.class === 'Cephalopoda' || (fish as any).species_type === 'cephalopod';
  const speciesType = isCephalopod ? 'cephalopod (octopus, squid, or cuttlefish)' : 'fish';
  
  return `You are a marine biology expert specializing in ${speciesType} species data enrichment. Your task is to enrich ${speciesType} data following a strict, canonical schema.

CRITICAL RULES:
1. NEVER invent depth ranges - if unknown, set depth_range_m to null and confidence.depth_range_m to "low"
2. NEVER guess FAO area codes - only use if explicitly available, otherwise set to null with "low" confidence
3. Set needs_review = true if depth missing, FAO missing, toxicity uncertain, or sources conflict
4. Be conservative with risk flags - if uncertain, set to false with "low" confidence

Input Data:
- Scientific Name: ${fish.scientific_name}
- Common Name: ${fish.common_name || 'N/A'}
- Water Type: ${fish.water_type || 'unknown'}
- Is Toxic: ${isToxic}
- Is Dangerous: ${fish.is_dangerous || false}
${fish.habitat ? `- Habitat: ${fish.habitat}` : ''}
${fish.depth_min && fish.depth_max ? `- Depth Range: ${fish.depth_min}-${fish.depth_max}m` : ''}
${fish.countries && fish.countries.length > 0 ? `- Countries: ${fish.countries.join(', ')}` : ''}
${fish.fao_areas && fish.fao_areas.length > 0 ? `- FAO Areas: ${fish.fao_areas.join(', ')}` : ''}

IMPORTANT: 
- You MUST provide common_names as an array with at least one name
- You MUST provide distribution_regions - include the species' known global distribution
- If countries include Mediterranean countries, include "Mediterranean Sea" in distribution_regions
- Provide fishing_methods based on habitat_type${isCephalopod ? ' (for cephalopods: jigging, bottom bait)' : ''}
${isCephalopod ? '- Note: This is a cephalopod, adjust descriptions and fishing methods accordingly.' : ''}

Return ONLY valid JSON following this schema:
{
  "scientific_name": "${fish.scientific_name}",
  "common_names": ["array of common names"],
  "water_type": "marine | freshwater | brackish",
  "taxonomy": {"family": "string | null", "genus": "string | null"},
  "habitat_type": ["array of habitat types"],
  "depth_range_m": {"min": number, "max": number} | null,
  "distribution_regions": ["array of macro regions"],
  "fao_areas": ["array of FAO codes"] | null,
  "fishing_methods": ["array of fishing methods"],
  "typical_size_cm": {"common": number | null, "max": number | null},
  "trophy_threshold_cm": number | null,
  "diet": ["array of diet items"],
  "risk_flags": {
    "toxic_to_eat": boolean,
    "toxic_to_handle": boolean,
    "toxicity_types": ["array"]
  },
  "description": "REQUIRED: comprehensive 2-3 sentence description",
  "toxicity_mechanism": "string | null (REQUIRED if toxic_to_handle=true)",
  "confidence": {
    "depth_range_m": "high | medium | low",
    "distribution_regions": "high | medium | low",
    "fao_areas": "high | medium | low",
    "fishing_methods": "high | medium | low",
    "trophy_threshold_cm": "high | medium | low",
    "risk_flags": "high | medium | low"
  },
  "data_sources": [{"source": "WoRMS", "reference_id": "string", "fields": ["array"]}],
  "image_filename": "string",
  "missing_fields": ["array"],
  "needs_review": boolean
}`;
}

/**
 * Enhance a single species record using OpenAI
 */
export async function enhanceSpecies(
  fish: FishSpecies,
  retries = 2
): Promise<CanonicalFishRecord | null> {
  const prompt = createEnhancementPrompt(fish);
  const openai = getOpenAIClient();
  
  console.log(`🤖 Enhancing: ${fish.common_name} (${fish.scientific_name})`);
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) {
        console.log(`   Retry attempt ${attempt}/${retries}...`);
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
      
      const result = await generateText({
        model: openai('gpt-4o-mini'),
        system: 'You are a marine biology expert. Always respond with valid JSON only, no markdown formatting. Follow the schema exactly.',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.2,
        maxOutputTokens: 2000,
      });

      const content = result.text.trim();
      
      // Track token usage for cost calculation
      const usage = result.usage;
      if (usage) {
        const inputTokens = usage.inputTokens || 0;
        const outputTokens = usage.outputTokens || 0;
        const cost = (inputTokens / 1_000_000) * 0.15 + (outputTokens / 1_000_000) * 0.60;
        console.log(`   💰 Tokens: ${inputTokens} in + ${outputTokens} out = $${cost.toFixed(6)}`);
      }
      
      if (!content) {
        throw new Error('Empty response from OpenAI');
      }
      
      const parsed = parseJSONResponse(content);
      
      if (!parsed) {
        if (attempt < retries) continue;
        throw new Error('Failed to parse JSON after all retries');
      }
      
      // Basic validation - full validation should be done by caller
      if (!parsed.description || !parsed.common_names || !Array.isArray(parsed.common_names)) {
        if (attempt < retries) continue;
        throw new Error('Invalid response structure');
      }
      
      console.log(`✅ Enhanced data received`);
      return parsed as CanonicalFishRecord;
    } catch (error) {
      const isLastAttempt = attempt === retries;
      
      if (isLastAttempt) {
        console.error(`❌ Error enhancing ${fish.common_name} after ${retries + 1} attempts:`);
        if (error instanceof Error) {
          console.error(`   Message: ${error.message}`);
        }
        return null;
      }
      
      console.warn(`   ⚠️  Attempt ${attempt + 1} failed, retrying...`);
    }
  }
  
  return null;
}

/**
 * Map canonical record to FishSpecies update data
 */
export function mapCanonicalToFishSpecies(
  canonical: CanonicalFishRecord,
  originalFish: FishSpecies
): Partial<FishSpecies> {
  const updateData: Partial<FishSpecies> = {
    description: canonical.description,
    last_updated: new Date().toISOString(),
  };

  // Add toxicity_mechanism if toxic
  if (canonical.risk_flags.toxic_to_handle || canonical.risk_flags.toxic_to_eat) {
    updateData.is_toxic = true;
    if (canonical.toxicity_mechanism) {
      updateData.toxicity_mechanism = canonical.toxicity_mechanism;
    }
  }

  // Update depth if available
  if (canonical.depth_range_m) {
    updateData.depth_min = canonical.depth_range_m.min;
    updateData.depth_max = canonical.depth_range_m.max;
  }

  // Calculate difficulty from fishing methods and species type
  const difficulty = calculateDifficulty(
    canonical.fishing_methods,
    originalFish.class === 'Cephalopoda' || (originalFish as any).species_type === 'cephalopod'
  );

  // Store enhanced metadata
  updateData.enhanced_metadata = {
    canonical_record: canonical,
    enriched_at: new Date().toISOString(),
    distribution_regions: canonical.distribution_regions,
    fishing_methods: canonical.fishing_methods,
    typical_size_cm: canonical.typical_size_cm,
    trophy_threshold_cm: canonical.trophy_threshold_cm,
    difficulty: difficulty, // Store calculated difficulty
    confidence: canonical.confidence,
    needs_review: canonical.needs_review,
    missing_fields: canonical.missing_fields,
    data_sources: canonical.data_sources,
    image_filename: canonical.image_filename,
  };

  return updateData;
}

/**
 * Calculate difficulty rating from fishing methods and species type
 * This is the single source of truth for difficulty calculation
 */
function calculateDifficulty(
  fishingMethods: string[],
  isCephalopod: boolean
): 'Easy' | 'Intermediate' | 'Hard' | 'Advanced' | 'Expert' {
  const methodCount = fishingMethods?.length || 0;
  const methods = fishingMethods || [];

  if (isCephalopod) {
    // Cephalopods are generally more challenging to catch
    // Squid jigging requires skill, timing, and specific conditions
    // Octopus and cuttlefish often require specialized techniques
    if (methodCount >= 4) {
      return 'Intermediate'; // Even with many methods, cephalopods aren't "Easy"
    } else if (methodCount >= 2) {
      return 'Hard';
    } else if (methodCount === 1) {
      return 'Hard'; // Single method for cephalopods is challenging
    } else {
      return 'Expert';
    }
    
    // If it's primarily jigging (common for squid), it's typically Intermediate to Hard
    if (methods.some(m => m.toLowerCase().includes('jig'))) {
      return methodCount >= 3 ? 'Intermediate' : 'Hard';
    }
  } else {
    // Original logic for fish
    if (methodCount >= 4) {
      return 'Easy';
    } else if (methodCount >= 2) {
      return 'Intermediate';
    } else if (methodCount === 1) {
      return 'Hard';
    } else {
      return 'Expert';
    }
  }
  
  return 'Easy'; // Default fallback
}

