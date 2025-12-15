/**
 * API Request & Response Types
 */

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  count?: number;
  pagination?: {
    limit: number;
    offset: number;
    total: number;
  };
}

export interface ValidationRequest {
  scientific_name: string;
  country_code?: string;
  fao_area?: number;
  coordinates?: {
    lat: number;
    lon: number;
  };
  water_type?: 'saltwater' | 'freshwater' | 'brackish' | 'mixed';
}

export interface ValidationResponse {
  is_valid: boolean;
  confidence: 'high' | 'medium' | 'low';
  found_in_countries: string[];
  found_in_fao_areas: number[];
  message: string;
  reasons?: string[];
}

export interface SearchFilters {
  country?: string;
  fao_area?: number;
  water_type?: string;
  family?: string;
  limit?: number;
  offset?: number;
}

