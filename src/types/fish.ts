/**
 * Fish Species Data Types
 */

export interface FishSpecies {
  scientific_name: string;
  common_name: string;
  family: string;
  genus: string;
  species: string;
  spec_code: number;
  
  // Classification
  order?: string;
  class?: string;
  species_type?: 'fish' | 'cephalopod'; // Distinguish fish from cephalopods
  
  // Habitat
  water_type: 'saltwater' | 'freshwater' | 'brackish' | 'mixed';
  habitat?: string;
  depth_min?: number;
  depth_max?: number;
  
  // Distribution
  countries: string[];
  fao_areas: number[];
  
  // Physical characteristics
  max_length_cm?: number;
  max_weight_kg?: number;
  common_length_cm?: number;
  
  // Risk & importance
  vulnerability?: number;
  is_dangerous: boolean;
  is_toxic: boolean;
  importance?: string;
  
  // Enhanced fields (from enhancement script)
  description?: string | null;
  toxicity_mechanism?: string | null;
  enhanced_metadata?: {
    canonical_record?: any;
    enriched_at?: string;
    distribution_regions?: string[];
    fishing_methods?: string[];
    typical_size_cm?: { common: number | null; max: number | null };
    trophy_threshold_cm?: number | null;
    confidence?: any;
    needs_review?: boolean;
    missing_fields?: string[];
    data_sources?: Array<any>;
    image_filename?: string;
  };
  
  // URLs
  fishbase_url: string;
  image_url?: string;
  
  // Metadata
  last_updated: string;
  data_quality: 'verified' | 'unverified';
}

export interface FishSpeciesSimplified {
  scientific_name: string;
  common_name: string;
  spec_code: number;
  water_type: string;
  image_url?: string;
  family?: string;
  country_code?: string;  // For country index
  fao_area?: number;      // For FAO index
}

export interface SyncMetadata {
  sync_id: string;
  version: string;
  total_species: number;
  last_sync_time: string;
  sync_duration_seconds: number;
  source_url: string;
  status: 'success' | 'failed' | 'in_progress';
  error_message?: string;
}

