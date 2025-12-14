/**
 * Fish Data Enhancement Script - DynamoDB Version
 * 
 * This script enhances existing fish data in DynamoDB using OpenAI.
 * Follows the Canonical Fish Record schema with strict validation.
 * 
 * ⚠️ BACKEND COMPATIBILITY:
 * This script is designed to be NON-BREAKING for lishka-backend:
 * - Preserves all backend-critical fields: water_type, countries, fao_areas
 * - Only adds new fields: description, toxicity_mechanism, enhanced_metadata
 * - Enhanced canonical data stored in enhanced_metadata.canonical_record (supplementary)
 * - Backend continues to use original fields for filtering/validation
 * 
 * Usage:
 *   npm run enhance-fish-data [options]
 * 
 * Options:
 *   --limit=N        Process only N records (default: all)
 *   --toxic-only     Only process toxic fish (is_toxic=true)
 *   --missing-only   Only process fish missing toxicity_mechanism
 *   --dry-run        Don't update database, just show what would be updated
 *   --concurrency=N  Number of parallel requests (default: 10, max recommended: 50)
 *   --show-comparison Show before/after comparison for each record (always shown in dry-run)
 *   --stage=dev      AWS stage (default: dev)
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync } from 'fs';

// Load environment variables from .env file
const envPath = resolve(process.cwd(), '.env');

if (!existsSync(envPath)) {
  console.warn(`⚠️  Warning: .env file not found at ${envPath}`);
  console.warn('   Attempting to load from current directory...');
}

const result = config({ path: envPath });

if (result.error && !process.env.OPENAI_API_KEY) {
  console.error('❌ Error loading .env file:', result.error.message);
  console.error(`   Expected location: ${envPath}`);
  console.error('   Please ensure .env file exists with required variables.');
  process.exit(1);
}

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

// Environment variables
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const AWS_REGION = process.env.AWS_REGION || 'eu-central-1';
const STAGE = process.argv.find(arg => arg.startsWith('--stage='))?.split('=')[1] || 'prod';

if (!OPENAI_API_KEY) {
  console.error('❌ Missing OpenAI API key');
  console.error('   Required: OPENAI_API_KEY');
  console.error(`   .env file location: ${envPath}`);
  process.exit(1);
}

// Initialize clients
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const dynamodb = DynamoDBDocumentClient.from(dynamoClient);
const openai = createOpenAI({ apiKey: OPENAI_API_KEY });

// Table name
const TABLE_NAME = `fish-api-microservice-species-${STAGE}`;

// Controlled Vocabularies (Strict Enums)
const WATER_TYPES = ['marine', 'freshwater', 'brackish'] as const;
const HABITAT_TYPES = ['pelagic', 'demersal', 'reef-associated', 'benthic', 'estuarine'] as const;
const FISHING_METHODS = ['spinning', 'bottom bait', 'jigging', 'trolling', 'fly', 'spearfishing', 'trapping'] as const;
const TOXICITY_TYPES = ['venomous_spines', 'venomous_fangs', 'skin_toxins', 'internal_organs_toxic', 'ciguatera_risk', 'poisonous_if_ingested'] as const;
const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;

type WaterType = typeof WATER_TYPES[number];
type HabitatType = typeof HABITAT_TYPES[number];
type FishingMethod = typeof FISHING_METHODS[number];
type ToxicityType = typeof TOXICITY_TYPES[number];
type ConfidenceLevel = typeof CONFIDENCE_LEVELS[number];

interface FishRecord {
  scientific_name: string;
  common_name: string;
  family?: string;
  genus?: string;
  species?: string;
  spec_code: number;
  water_type: 'saltwater' | 'freshwater' | 'brackish' | 'mixed';
  habitat?: string;
  depth_min?: number;
  depth_max?: number;
  countries: string[];
  fao_areas: number[];
  is_dangerous: boolean;
  is_toxic: boolean;
  toxicity_mechanism?: string | null;
  description?: string | null;
  [key: string]: any;
}

interface CanonicalFishRecord {
  scientific_name: string;
  common_names: string[];
  water_type: WaterType;
  taxonomy: {
    family: string | null;
    genus: string | null;
  };
  habitat_type: HabitatType[];
  depth_range_m: {
    min: number;
    max: number;
  } | null;
  angler_depth_notes: string | null;
  distribution_regions: string[];
  fao_areas: string[] | null;
  fishing_methods: FishingMethod[];
  typical_size_cm: {
    common: number | null;
    max: number | null;
  };
  trophy_threshold_cm: number | null;
  diet: string[];
  risk_flags: {
    toxic_to_eat: boolean;
    toxic_to_handle: boolean;
    toxicity_types: ToxicityType[];
  };
  description: string;
  toxicity_mechanism?: string | null;
  confidence: {
    depth_range_m: ConfidenceLevel;
    distribution_regions: ConfidenceLevel;
    fao_areas: ConfidenceLevel;
    fishing_methods: ConfidenceLevel;
    trophy_threshold_cm: ConfidenceLevel;
    risk_flags: ConfidenceLevel;
  };
  data_sources: Array<{
    source: 'FishBase' | 'WoRMS' | 'FAO ASFIS';
    reference_id: string;
    fields: string[];
  }>;
  image_filename: string;
  missing_fields: string[];
  needs_review: boolean;
}

/**
 * Generate enhancement prompt for OpenAI following the Canonical Fish Record schema
 */
function createEnhancementPrompt(fish: FishRecord): string {
  const isToxic = fish.is_toxic || false;
  const isCephalopod = fish.class === 'Cephalopoda' || fish.species_type === 'cephalopod';
  const speciesType = isCephalopod ? 'cephalopod (octopus, squid, or cuttlefish)' : 'fish';
  
  return `You are a marine biology expert specializing in ${speciesType} species data enrichment. Your task is to enrich ${speciesType} data following a strict, canonical schema.

CRITICAL RULES:
1. NEVER invent depth ranges - if unknown, set depth_range_m to null and confidence.depth_range_m to "low"
2. NEVER guess FAO area codes - only use if explicitly available from FishBase/FAO ASFIS, otherwise set to null with "low" confidence
3. Use ONLY the controlled vocabularies provided below
4. Set needs_review = true if depth missing, FAO missing, toxicity uncertain, or sources conflict
5. Be conservative with risk flags - if uncertain, set to false with "low" confidence

Input Fish Data:
- Scientific Name: ${fish.scientific_name}
- Common Name: ${fish.common_name || 'N/A'}
- Water Type: ${fish.water_type || 'unknown'}
- Is Toxic: ${isToxic}
- Is Dangerous: ${fish.is_dangerous || false}
${fish.habitat ? `- Habitat: ${fish.habitat}` : ''}
${fish.depth_min && fish.depth_max ? `- Depth Range: ${fish.depth_min}-${fish.depth_max}m` : ''}
${fish.countries.length > 0 ? `- Countries: ${fish.countries.join(', ')}` : ''}
${fish.fao_areas.length > 0 ? `- FAO Areas: ${fish.fao_areas.join(', ')}` : ''}

IMPORTANT: 
- You MUST provide common_names as an array with at least one name (use the input common name if provided, or infer from scientific name)
- You MUST provide distribution_regions - include the species' known global distribution
- If countries include Mediterranean countries (Malta, Italy, Greece, etc.), include "Mediterranean Sea" in distribution_regions
- If countries include Atlantic countries, include "Eastern Atlantic" in distribution_regions
- Provide fishing_methods based on habitat_type:
  ${isCephalopod 
    ? '- For cephalopods: demersal/reef-associated → jigging, bottom bait; pelagic → jigging, trolling'
    : '- For fish: demersal/reef-associated → bottom bait, pelagic → spinning/trolling'
  }
- If taxonomy (family/genus) is not explicitly known, use the input values or try to infer from scientific name
${isCephalopod ? '- Note: This is a cephalopod (octopus, squid, or cuttlefish), not a fish. Adjust descriptions and fishing methods accordingly.' : ''}

CONTROLLED VOCABULARIES (use ONLY these values):

water_type: ${WATER_TYPES.join(' | ')} (map: saltwater→marine, freshwater→freshwater, brackish→brackish, mixed→marine)
habitat_type (array): ${HABITAT_TYPES.join(' | ')}
  - Note: Use "reef-associated" for coastal/inshore areas, "demersal" for bottom-dwelling, "pelagic" for open water, "benthic" for seafloor, "estuarine" for rivers/estuaries
fishing_methods (array): ${FISHING_METHODS.join(' | ')}
toxicity_types (array): ${TOXICITY_TYPES.join(' | ')}
confidence levels: ${CONFIDENCE_LEVELS.join(' | ')}

REQUIRED OUTPUT JSON SCHEMA:
{
  "scientific_name": "string (exact match from input)",
  "common_names": ["string array - MUST include at least one common name"],
  "water_type": "marine | freshwater | brackish",
  "taxonomy": {
    "family": "string | null",
    "genus": "string | null"
  },
  "habitat_type": ["array of habitat types from controlled vocabulary"],
  "depth_range_m": {
    "min": number,
    "max": number
  } | null,
  "angler_depth_notes": "string | null (practical fishing depth notes)",
  "distribution_regions": ["array of macro regions like 'Mediterranean Sea', 'Eastern Atlantic'"],
  "fao_areas": ["array of FAO codes like '37', '27'] | null (ONLY if explicitly available)",
  "fishing_methods": ["array from controlled vocabulary - MUST provide at least one method"],
  "typical_size_cm": {
    "common": number | null,
    "max": number | null
  },
  "trophy_threshold_cm": number | null (angling milestone, not max size),
  "diet": ["array of diet items"],
  "risk_flags": {
    "toxic_to_eat": boolean,
    "toxic_to_handle": boolean,
    "toxicity_types": ["array from controlled vocabulary"]
  },
  "description": "string - REQUIRED: A comprehensive 2-3 sentence description of the ${speciesType} species including physical characteristics, habitat, behavior, and ${isCephalopod ? 'fishing/angling relevance' : 'angling relevance'}",
  "toxicity_mechanism": "string | null - REQUIRED if toxic_to_handle=true: Detailed explanation of how toxicity works",
  "confidence": {
    "depth_range_m": "high | medium | low",
    "distribution_regions": "high | medium | low",
    "fao_areas": "high | medium | low",
    "fishing_methods": "high | medium | low",
    "trophy_threshold_cm": "high | medium | low",
    "risk_flags": "high | medium | low"
  },
  "data_sources": [
    {
      "source": "FishBase | WoRMS | FAO ASFIS",
      "reference_id": "string",
      "fields": ["array of field names this source provided"]
    }
  ],
  "image_filename": "string (lowercase scientific name, no spaces/punctuation, .png)",
  "missing_fields": ["array of field names that are null/unknown"],
  "needs_review": boolean
}

VALIDATION RULES:
- description: REQUIRED - MUST provide a comprehensive 2-3 sentence description. Never leave this null or empty.
- toxicity_mechanism: REQUIRED if toxic_to_handle=true - MUST provide detailed explanation. If toxic_to_handle=false, this can be null.
- depth_range_m: If unknown, MUST be null, confidence = "low", add "depth_range_m" to missing_fields
- fao_areas: If unknown, MUST be null, confidence = "low", add "fao_areas" to missing_fields
- distribution_regions: Use macro regions only (Mediterranean Sea, Eastern Atlantic, etc.)
- missing_fields: List ALL fields that are null or unknown (do NOT include description or toxicity_mechanism if provided)
- needs_review: true if depth missing, FAO missing, toxicity uncertain, or sources conflict

Return ONLY valid JSON, no markdown formatting, no explanations.`;
}

/**
 * Map common invalid habitat types to valid ones
 */
function mapHabitatType(invalidType: string): HabitatType | null {
  const mapping: Record<string, HabitatType> = {
    'coastal': 'reef-associated',
    'coastal waters': 'reef-associated',
    'inshore': 'reef-associated',
    'nearshore': 'reef-associated',
    'shallow': 'reef-associated',
    'deep': 'demersal',
    'deep water': 'demersal',
    'open ocean': 'pelagic',
    'oceanic': 'pelagic',
    'offshore': 'pelagic',
    'bottom': 'benthic',
    'seafloor': 'benthic',
    'river': 'estuarine',
    'riverine': 'estuarine',
    'freshwater': 'estuarine',
  };
  
  const normalized = invalidType.toLowerCase().trim();
  return mapping[normalized] || null;
}

/**
 * Validate controlled vocabulary values
 */
function validateControlledVocabulary<T extends readonly string[]>(
  value: string,
  allowedValues: T,
  fieldName: string
): value is T[number] {
  if (!allowedValues.includes(value as T[number])) {
    console.warn(`   ⚠️  Invalid ${fieldName}: "${value}". Must be one of: ${allowedValues.join(', ')}`);
    return false;
  }
  return true;
}

/**
 * Normalize scientific name to image filename
 */
function generateImageFilename(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/\s+/g, '') + '.png';
}

/**
 * Map water type from DynamoDB format to canonical format
 */
function mapWaterType(waterType: string): WaterType {
  const mapping: Record<string, WaterType> = {
    'saltwater': 'marine',
    'freshwater': 'freshwater',
    'brackish': 'brackish',
    'mixed': 'marine',
  };
  return mapping[waterType.toLowerCase()] || 'marine';
}

/**
 * Validate and normalize canonical fish record
 */
function validateCanonicalRecord(data: any, originalFish: FishRecord): CanonicalFishRecord | null {
  try {
    if (!data.scientific_name || typeof data.scientific_name !== 'string') {
      console.warn('   ⚠️  Missing or invalid scientific_name');
      return null;
    }

    // Validate water_type
    if (!validateControlledVocabulary(data.water_type, WATER_TYPES, 'water_type')) {
      data.water_type = mapWaterType(originalFish.water_type);
    }

    // Validate habitat_type array
    if (!Array.isArray(data.habitat_type)) {
      data.habitat_type = [];
    } else {
      data.habitat_type = data.habitat_type
        .map((h: string) => {
          const mapped = mapHabitatType(h);
          if (mapped) {
            console.log(`   ℹ️  Mapped habitat_type "${h}" → "${mapped}"`);
            return mapped;
          }
          return h;
        })
        .filter((h: string) => {
          const isValid = validateControlledVocabulary(h, HABITAT_TYPES, 'habitat_type');
          if (!isValid) {
            console.warn(`   ⚠️  Removing invalid habitat_type: "${h}"`);
          }
          return isValid;
        });
    }

    // Validate fishing_methods array
    if (!Array.isArray(data.fishing_methods)) {
      data.fishing_methods = [];
    } else {
      data.fishing_methods = data.fishing_methods.filter((m: string) => 
        validateControlledVocabulary(m, FISHING_METHODS, 'fishing_methods')
      );
    }

    // Validate toxicity_types array
    if (!Array.isArray(data.risk_flags?.toxicity_types)) {
      data.risk_flags = data.risk_flags || {};
      data.risk_flags.toxicity_types = [];
    } else {
      data.risk_flags.toxicity_types = data.risk_flags.toxicity_types.filter((t: string) => 
        validateControlledVocabulary(t, TOXICITY_TYPES, 'toxicity_types')
      );
    }

    // Validate confidence levels
    const confidenceFields = ['depth_range_m', 'distribution_regions', 'fao_areas', 'fishing_methods', 'trophy_threshold_cm', 'risk_flags'];
    if (!data.confidence) data.confidence = {};
    
    for (const field of confidenceFields) {
      if (!validateControlledVocabulary(data.confidence[field] || 'low', CONFIDENCE_LEVELS, `confidence.${field}`)) {
        data.confidence[field] = 'low';
      }
    }

    // Validate depth_range_m
    if (data.depth_range_m !== null) {
      if (typeof data.depth_range_m.min !== 'number' || typeof data.depth_range_m.max !== 'number') {
        console.warn('   ⚠️  Invalid depth_range_m structure, setting to null');
        data.depth_range_m = null;
        data.confidence.depth_range_m = 'low';
        if (!data.missing_fields) data.missing_fields = [];
        if (!data.missing_fields.includes('depth_range_m')) {
          data.missing_fields.push('depth_range_m');
        }
      } else if (data.depth_range_m.min > data.depth_range_m.max) {
        console.warn('   ⚠️  Invalid depth_range_m (min > max), setting to null');
        data.depth_range_m = null;
        data.confidence.depth_range_m = 'low';
      }
    }

    // Ensure missing_fields is an array
    if (!Array.isArray(data.missing_fields)) {
      data.missing_fields = [];
    }

    // Generate image_filename if missing
    if (!data.image_filename || typeof data.image_filename !== 'string') {
      data.image_filename = generateImageFilename(data.scientific_name);
    } else {
      if (!data.image_filename.endsWith('.png')) {
        data.image_filename = generateImageFilename(data.scientific_name);
      }
    }

    // Ensure description is always present
    if (!data.description || typeof data.description !== 'string' || !data.description.trim()) {
      console.warn('   ⚠️  Missing description - generating fallback...');
      const habitatDesc = data.habitat_type.length > 0 ? data.habitat_type.join(' and ') : 'marine';
      const waterDesc = data.water_type || 'marine';
      const isCephalopod = originalFish.class === 'Cephalopoda' || originalFish.species_type === 'cephalopod';
      const speciesType = isCephalopod ? 'cephalopod' : 'fish';
      const targetingNote = isCephalopod ? 'commonly caught by fishermen' : 'commonly targeted by anglers';
      data.description = `${data.common_names[0] || data.scientific_name} is a ${waterDesc} ${speciesType} species${habitatDesc !== 'marine' ? ` found in ${habitatDesc} habitats` : ''}. ${data.risk_flags?.toxic_to_handle ? 'This species should be handled with caution due to toxicity.' : `This species is ${targetingNote}.`}`;
      console.log(`   ℹ️  Generated fallback description`);
    }
    
    // Ensure toxicity_mechanism is present for toxic fish
    if (data.risk_flags?.toxic_to_handle && (!data.toxicity_mechanism || !data.toxicity_mechanism.trim())) {
      console.warn('   ⚠️  Missing toxicity_mechanism for toxic fish - generating from toxicity_types...');
      if (data.risk_flags.toxicity_types && data.risk_flags.toxicity_types.length > 0) {
        const descriptions: Record<ToxicityType, string> = {
          venomous_spines: 'Venom from spines can cause pain and swelling',
          venomous_fangs: 'Venomous fangs can inject toxins',
          skin_toxins: 'Skin contains toxic substances',
          internal_organs_toxic: 'Internal organs contain toxins',
          ciguatera_risk: 'Risk of ciguatera poisoning',
          poisonous_if_ingested: 'Poisonous if ingested',
        };
        data.toxicity_mechanism = data.risk_flags.toxicity_types
          .map((type: ToxicityType) => descriptions[type] || type)
          .join('. ');
      } else {
        data.toxicity_mechanism = 'Toxic species - handle with caution';
      }
      console.log(`   ℹ️  Generated toxicity_mechanism: ${data.toxicity_mechanism}`);
    }

    // Ensure needs_review is boolean
    if (typeof data.needs_review !== 'boolean') {
      data.needs_review = 
        data.depth_range_m === null ||
        data.fao_areas === null ||
        data.confidence.risk_flags === 'low' ||
        data.missing_fields.length > 0;
    }

    // Ensure common_names is array and not empty
    if (!Array.isArray(data.common_names) || data.common_names.length === 0) {
      const originalCommonName = originalFish.common_name || originalFish.scientific_name;
      data.common_names = originalCommonName ? [originalCommonName] : [originalFish.scientific_name];
    }
    
    data.common_names = data.common_names.filter((name: string) => name && name.trim());
    
    if (data.common_names.length === 0) {
      data.common_names = [originalFish.scientific_name];
    }

    // Ensure distribution_regions is array
    if (!Array.isArray(data.distribution_regions)) {
      data.distribution_regions = [];
    }
    
    // Infer distribution from countries if available
    if (data.distribution_regions.length === 0 && originalFish.countries.length > 0) {
      const countries = originalFish.countries.map(c => c.toLowerCase());
      const mediterraneanCountries = ['malta', 'italy', 'greece', 'spain', 'france', 'croatia', 'turkey', 'cyprus', 'tunisia', 'algeria', 'libya', 'egypt'];
      
      if (countries.some(c => mediterraneanCountries.some(mc => c.includes(mc)))) {
        data.distribution_regions.push('Mediterranean Sea');
        data.confidence.distribution_regions = 'medium';
        console.log(`   ℹ️  Inferred distribution: Mediterranean Sea (from countries: ${originalFish.countries.join(', ')})`);
      }
      
      const atlanticCountries = ['portugal', 'spain', 'france', 'uk', 'ireland', 'norway'];
      if (countries.some(c => atlanticCountries.some(ac => c.includes(ac)))) {
        data.distribution_regions.push('Eastern Atlantic');
        data.confidence.distribution_regions = 'medium';
      }
    }

    // Ensure diet is array
    if (!Array.isArray(data.diet)) {
      data.diet = [];
    }
    
    // Ensure fishing_methods has defaults if empty
    if (!Array.isArray(data.fishing_methods) || data.fishing_methods.length === 0) {
      if (data.habitat_type && data.habitat_type.includes('demersal')) {
        data.fishing_methods = ['bottom bait'];
        data.confidence.fishing_methods = 'low';
      } else if (data.habitat_type && data.habitat_type.includes('pelagic')) {
        data.fishing_methods = ['spinning', 'trolling'];
        data.confidence.fishing_methods = 'low';
      } else {
        data.fishing_methods = [];
      }
    }

    // Ensure data_sources is array
    if (!Array.isArray(data.data_sources)) {
      data.data_sources = [];
    }

    return data as CanonicalFishRecord;
  } catch (error) {
    console.error('   ❌ Validation error:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

/**
 * Parse JSON from OpenAI response with robust error handling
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
    console.error(`   JSON parsing error:`, error instanceof Error ? error.message : String(error));
    console.error(`   Raw content preview:`, content.substring(0, 300));
    return null;
  }
}

/**
 * Enhance a single fish record using OpenAI with retry logic
 */
async function enhanceFishRecord(fish: FishRecord, retries = 2): Promise<CanonicalFishRecord | null> {
  const prompt = createEnhancementPrompt(fish);
  
  console.log(`\n🤖 Enhancing: ${fish.common_name} (${fish.scientific_name})`);
  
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
      
      if (!content) {
        throw new Error('Empty response from OpenAI');
      }
      
      const parsed = parseJSONResponse(content);
      
      if (!parsed) {
        if (attempt < retries) continue;
        throw new Error('Failed to parse JSON after all retries');
      }
      
      const validated = validateCanonicalRecord(parsed, fish);
      
      if (validated) {
        console.log(`✅ Enhanced data received and validated`);
        return validated;
      }
      
      if (attempt < retries) continue;
      throw new Error('Failed validation after all retries');
    } catch (error) {
      const isLastAttempt = attempt === retries;
      
      if (isLastAttempt) {
        console.error(`❌ Error enhancing ${fish.common_name} after ${retries + 1} attempts:`);
        if (error instanceof Error) {
          console.error(`   Message: ${error.message}`);
        } else {
          console.error(`   Error:`, error);
        }
        return null;
      }
      
      console.warn(`   ⚠️  Attempt ${attempt + 1} failed, retrying...`);
    }
  }
  
  return null;
}

/**
 * Map canonical record to DynamoDB update format
 */
/**
 * Map canonical fish record to DynamoDB update structure
 * 
 * ⚠️ CRITICAL: This function MUST preserve backend-critical fields:
 * - water_type: Must remain "saltwater" | "freshwater" | "mixed" (NOT "marine")
 * - countries: Must remain as country code array (NOT distribution_regions)
 * - fao_areas: Must remain as number array (NOT string array or null)
 * 
 * These fields are used by lishka-backend for filtering and validation.
 * Only add new fields or update safe fields (description, toxicity_mechanism, etc.)
 */
function mapCanonicalToDynamoDB(canonical: CanonicalFishRecord, originalFish: FishRecord): any {
  const updateData: any = {
    // Update existing fields (safe to update)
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
    originalFish.class === 'Cephalopoda' || originalFish.species_type === 'cephalopod'
  );

  // Store canonical data in enhanced_metadata field
  // This is ADDITIONAL data - does NOT replace original fields
  updateData.enhanced_metadata = {
    canonical_record: canonical,
    enriched_at: new Date().toISOString(),
    distribution_regions: canonical.distribution_regions, // NEW field (supplements countries)
    fishing_methods: canonical.fishing_methods, // NEW field
    typical_size_cm: canonical.typical_size_cm, // NEW field
    trophy_threshold_cm: canonical.trophy_threshold_cm, // NEW field
    difficulty: difficulty, // Calculated difficulty rating
    confidence: canonical.confidence, // NEW field
    needs_review: canonical.needs_review, // NEW field
    missing_fields: canonical.missing_fields, // NEW field
    data_sources: canonical.data_sources, // NEW field
    image_filename: canonical.image_filename, // NEW field
  };

  // ⚠️ DO NOT UPDATE THESE FIELDS - Backend depends on them:
  // - water_type (must stay "saltwater"/"freshwater"/"mixed", NOT "marine")
  // - countries (must stay as country code array)
  // - fao_areas (must stay as number array)
  // - common_name (preserved in originalFish)
  // - scientific_name (preserved in originalFish)
  // - family, genus, species (preserved in originalFish)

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

/**
 * Format a value for display
 */
function formatValue(value: any): string {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'none';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * Show before/after comparison
 */
function showBeforeAfterComparison(originalFish: FishRecord, canonical: CanonicalFishRecord, updateData: any): void {
  console.log(`\n   📊 BEFORE / AFTER COMPARISON:`);
  console.log(`   ${'='.repeat(70)}`);
  
  const comparisons = [
    {
      label: 'Scientific Name',
      before: originalFish.scientific_name || 'null',
      after: canonical.scientific_name,
    },
    {
      label: 'Common Names',
      before: originalFish.common_name || 'null',
      after: canonical.common_names.join(', ') || 'none',
    },
    {
      label: 'Water Type',
      before: originalFish.water_type || 'null',
      after: canonical.water_type,
    },
    {
      label: 'Habitat',
      before: originalFish.habitat || 'null',
      after: canonical.habitat_type.join(', ') || 'none',
    },
    {
      label: 'Depth Range',
      before: originalFish.depth_min && originalFish.depth_max ? `${originalFish.depth_min}-${originalFish.depth_max}m` : 'null',
      after: canonical.depth_range_m ? `${canonical.depth_range_m.min}-${canonical.depth_range_m.max}m` : 'null (needs review)',
    },
    {
      label: 'Distribution',
      before: originalFish.countries.join(', ') || 'null',
      after: canonical.distribution_regions.join(', ') || 'none',
    },
    {
      label: 'FAO Areas',
      before: originalFish.fao_areas.join(', ') || 'null',
      after: canonical.fao_areas ? canonical.fao_areas.join(', ') : 'null (needs review)',
    },
    {
      label: 'Fishing Methods',
      before: 'null',
      after: canonical.fishing_methods.join(', ') || 'none',
    },
    {
      label: 'Is Toxic',
      before: originalFish.is_toxic ? 'true' : 'false',
      after: canonical.risk_flags.toxic_to_eat || canonical.risk_flags.toxic_to_handle ? 'true' : 'false',
    },
    {
      label: 'Toxicity Mechanism',
      before: originalFish.toxicity_mechanism || 'null',
      after: updateData.toxicity_mechanism || 'null',
    },
    {
      label: 'Description',
      before: originalFish.description || 'null',
      after: updateData.description ? `${updateData.description.substring(0, 60)}...` : 'null',
    },
  ];

  comparisons.forEach(({ label, before, after }) => {
    const changed = before !== after && before !== 'null';
    const indicator = changed ? '✨' : '  ';
    console.log(`   ${indicator} ${label.padEnd(20)} | BEFORE: ${before.substring(0, 40).padEnd(40)} | AFTER: ${after.substring(0, 40)}`);
  });

  console.log(`\n   📦 NEW ENHANCED METADATA:`);
  if (updateData.enhanced_metadata) {
    console.log(`      - distribution_regions: ${canonical.distribution_regions.join(', ') || 'none'}`);
    console.log(`      - fishing_methods: ${canonical.fishing_methods.join(', ') || 'none'}`);
    console.log(`      - confidence scores: ${Object.keys(canonical.confidence).length} fields`);
    console.log(`      - needs_review: ${canonical.needs_review}`);
    if (canonical.missing_fields.length > 0) {
      console.log(`      - missing_fields: ${canonical.missing_fields.join(', ')}`);
    }
  }

  console.log(`   ${'='.repeat(70)}\n`);
}

/**
 * Update fish record in DynamoDB
 */
async function updateFishRecord(scientificName: string, canonical: CanonicalFishRecord, originalFish: FishRecord, dryRun: boolean): Promise<boolean> {
  const updateData = mapCanonicalToDynamoDB(canonical, originalFish);

  if (dryRun) {
    console.log(`   [DRY RUN] Would update record: ${scientificName}`);
    console.log(`   - Scientific Name: ${canonical.scientific_name}`);
    console.log(`   - Common Names: ${canonical.common_names.join(', ')}`);
    console.log(`   - Water Type: ${canonical.water_type}`);
    console.log(`   - Habitat Type: ${canonical.habitat_type.join(', ')}`);
    console.log(`   - Depth Range: ${canonical.depth_range_m ? `${canonical.depth_range_m.min}-${canonical.depth_range_m.max}m` : 'null (needs review)'}`);
    console.log(`   - Distribution: ${canonical.distribution_regions.join(', ') || 'none'}`);
    console.log(`   - FAO Areas: ${canonical.fao_areas ? canonical.fao_areas.join(', ') : 'null (needs review)'}`);
    console.log(`   - Fishing Methods: ${canonical.fishing_methods.join(', ') || 'none'}`);
    console.log(`   - Risk Flags: toxic_to_eat=${canonical.risk_flags.toxic_to_eat}, toxic_to_handle=${canonical.risk_flags.toxic_to_handle}`);
    console.log(`   - Toxicity Types: ${canonical.risk_flags.toxicity_types.join(', ') || 'none'}`);
    console.log(`   - Needs Review: ${canonical.needs_review}`);
    
    showBeforeAfterComparison(originalFish, canonical, updateData);
    return true;
  }

  try {
    // ⚠️ SAFEGUARD: Ensure we never overwrite backend-critical fields
    const protectedFields = ['water_type', 'countries', 'fao_areas', 'common_name', 'scientific_name', 'family', 'genus', 'species', 'spec_code'];
    const attemptedFields = Object.keys(updateData);
    const conflictingFields = attemptedFields.filter(field => protectedFields.includes(field));
    
    if (conflictingFields.length > 0) {
      console.error(`❌ SAFETY CHECK FAILED: Attempted to overwrite protected fields: ${conflictingFields.join(', ')}`);
      console.error(`   These fields are required by lishka-backend and must be preserved.`);
      console.error(`   Please review mapCanonicalToDynamoDB function.`);
      return false;
    }

    // Build update expression
    const updateExpressions: string[] = [];
    const expressionAttributeNames: Record<string, string> = {};
    const expressionAttributeValues: Record<string, any> = {};

    let attrCounter = 1;
    for (const [key, value] of Object.entries(updateData)) {
      const nameKey = `#attr${attrCounter}`;
      const valueKey = `:val${attrCounter}`;
      
      expressionAttributeNames[nameKey] = key;
      expressionAttributeValues[valueKey] = value;
      updateExpressions.push(`${nameKey} = ${valueKey}`);
      
      attrCounter++;
    }

    const updateExpression = `SET ${updateExpressions.join(', ')}`;

    await dynamodb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          scientific_name: scientificName,
        },
        UpdateExpression: updateExpression,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
      })
    );

    console.log(`✅ Updated record: ${scientificName}`);
    if (updateData.toxicity_mechanism) {
      console.log(`   Added toxicity_mechanism: "${updateData.toxicity_mechanism.substring(0, 60)}${updateData.toxicity_mechanism.length > 60 ? '...' : ''}"`);
    }
    
    const showComparison = process.argv.includes('--show-comparison');
    if (showComparison) {
      showBeforeAfterComparison(originalFish, canonical, updateData);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Error updating ${scientificName}:`, error instanceof Error ? error.message : String(error));
    return false;
  }
}

/**
 * Main processing function
 */
async function main() {
  const args = process.argv.slice(2);
  const limit = parseInt(args.find(arg => arg.startsWith('--limit='))?.split('=')[1] || '0') || undefined;
  const toxicOnly = args.includes('--toxic-only');
  const missingOnly = args.includes('--missing-only');
  const dryRun = args.includes('--dry-run');

  const concurrencyArg = args.find(arg => arg.startsWith('--concurrency='));
  const maxConcurrency = concurrencyArg 
    ? parseInt(concurrencyArg.split('=')[1]) || 10
    : 10;

  console.log('\n🐟 Fish Data Enhancement Script - DynamoDB Version');
  console.log('==================================================\n');
  console.log(`Options:`);
  console.log(`  Stage: ${STAGE}`);
  console.log(`  Table: ${TABLE_NAME}`);
  console.log(`  Limit: ${limit || 'all'}`);
  console.log(`  Toxic only: ${toxicOnly}`);
  console.log(`  Missing only: ${missingOnly}`);
  console.log(`  Dry run: ${dryRun}`);
  console.log(`  Concurrency: ${maxConcurrency} parallel requests\n`);

  // Scan DynamoDB table
  console.log('📥 Fetching fish records from DynamoDB...');
  
  let fishes: FishRecord[] = [];
  let lastEvaluatedKey: Record<string, any> | undefined;
  
  do {
    const scanParams: any = {
      TableName: TABLE_NAME,
    };

    if (lastEvaluatedKey) {
      scanParams.ExclusiveStartKey = lastEvaluatedKey;
    }

    if (limit && fishes.length >= limit) {
      break;
    }

    const result = await dynamodb.send(new ScanCommand(scanParams));
    
    if (result.Items) {
      let items = result.Items as FishRecord[];
      
      // Apply filters
      if (toxicOnly) {
        items = items.filter(f => f.is_toxic === true);
      }
      
      if (missingOnly) {
        items = items.filter(f => !f.toxicity_mechanism);
      }
      
      fishes.push(...items);
      
      if (limit && fishes.length >= limit) {
        fishes = fishes.slice(0, limit);
        break;
      }
    }
    
    lastEvaluatedKey = result.LastEvaluatedKey;
  } while (lastEvaluatedKey);

  if (fishes.length === 0) {
    console.log('ℹ️  No fish records found matching criteria');
    process.exit(0);
  }

  console.log(`✅ Found ${fishes.length} fish records to process\n`);

  // Process with controlled concurrency
  let successCount = 0;
  let failCount = 0;
  let skippedCount = 0;
  
  console.log(`\n⚡ Parallel processing enabled: ${maxConcurrency} concurrent requests\n`);

  async function processWithConcurrency<T, R>(
    items: T[],
    processor: (item: T, index: number) => Promise<R>,
    maxConcurrent: number
  ): Promise<void> {
    let currentIndex = 0;
    let completed = 0;
    const total = items.length;
    const startTime = Date.now();

    const workers = Array.from({ length: maxConcurrent }, async () => {
      while (currentIndex < items.length) {
        const index = currentIndex++;
        const item = items[index];
        
        try {
          await processor(item, index);
          completed++;
          
          if (completed % 10 === 0 || completed === total || completed % 100 === 0) {
            const progressPercent = Math.round((completed / total) * 100);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            const rate = (completed / ((Date.now() - startTime) / 1000)).toFixed(1);
            const remaining = total - completed;
            const eta = remaining > 0 ? ((remaining / parseFloat(rate)) / 60).toFixed(1) : '0';
            console.log(`   📊 Progress: ${completed}/${total} (${progressPercent}%) | Rate: ${rate}/s | ETA: ${eta}m`);
          }
        } catch (error) {
          completed++;
          console.error(`   ❌ Error processing item ${index + 1}:`, error instanceof Error ? error.message : String(error));
        }
      }
    });

    await Promise.all(workers);
  }

  await processWithConcurrency(
    fishes,
    async (fish, index) => {
      if (missingOnly && fish.toxicity_mechanism) {
        skippedCount++;
        return;
      }

      const canonical = await enhanceFishRecord(fish);
      
      if (canonical) {
        const updated = await updateFishRecord(fish.scientific_name, canonical, fish, dryRun);
        if (updated) {
          successCount++;
        } else {
          failCount++;
        }
      } else {
        failCount++;
      }
    },
    maxConcurrency
  );

  // Summary
  console.log('\n\n📊 Summary');
  console.log('===========');
  console.log(`Total records: ${fishes.length}`);
  console.log(`✅ Successful: ${successCount}`);
  console.log(`⏭️  Skipped: ${skippedCount}`);
  console.log(`❌ Failed: ${failCount}`);
  
  if (successCount > 0) {
    const successRate = ((successCount / (fishes.length - skippedCount)) * 100).toFixed(1);
    console.log(`\nSuccess rate: ${successRate}%`);
  }
  
  if (dryRun) {
    console.log('\n⚠️  DRY RUN MODE - No changes were made to the database');
    console.log('   Run without --dry-run to apply changes');
  } else {
    console.log('\n✅ Enhancement complete!');
  }
}

main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

