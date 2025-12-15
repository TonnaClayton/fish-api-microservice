/**
 * Fish Validation Logic
 */

import { FishSpecies } from '../types/fish';
import { ValidationResponse } from '../types/api';

/**
 * Validate if a fish species exists in a given location
 */
export function validateFishInLocation(
  fish: FishSpecies,
  countryCode?: string,
  faoArea?: number
): ValidationResponse {
  const foundInCountries = fish.countries || [];
  const foundInFAOAreas = fish.fao_areas || [];

  let isValid = false;
  let confidence: 'high' | 'medium' | 'low' = 'low';
  const reasons: string[] = [];

  // Check country match
  if (countryCode) {
    const countryMatch = foundInCountries.includes(countryCode.toUpperCase());
    if (countryMatch) {
      isValid = true;
      confidence = 'high';
      reasons.push(`Found in country ${countryCode}`);
    } else {
      reasons.push(`Not found in country ${countryCode}`);
    }
  }

  // Check FAO area match
  if (faoArea) {
    const faoMatch = foundInFAOAreas.includes(faoArea);
    if (faoMatch) {
      isValid = true;
      if (confidence !== 'high') {
        confidence = 'medium';
      }
      reasons.push(`Found in FAO area ${faoArea}`);
    } else {
      reasons.push(`Not found in FAO area ${faoArea}`);
    }
  }

  // If neither country nor FAO area provided, check if fish has any distribution data
  if (!countryCode && !faoArea) {
    if (foundInCountries.length > 0 || foundInFAOAreas.length > 0) {
      isValid = true;
      confidence = 'low';
      reasons.push('Species has distribution data');
    } else {
      reasons.push('No distribution data available');
    }
  }

  const message = isValid
    ? `Species confirmed in this location (${confidence} confidence)`
    : 'Species not found in this location';

  return {
    is_valid: isValid,
    confidence,
    found_in_countries: foundInCountries,
    found_in_fao_areas: foundInFAOAreas,
    message,
    reasons,
  };
}

/**
 * Determine water type from fish data
 */
export function determineWaterType(fishData: any): 'saltwater' | 'freshwater' | 'brackish' | 'mixed' {
  const fresh = fishData.Fresh === 1 || fishData.Fresh === -1;
  const brack = fishData.Brack === 1 || fishData.Brack === -1;
  const salt = fishData.Saltwater === 1 || fishData.Saltwater === -1;

  if (fresh && salt) return 'mixed';
  if (fresh && brack) return 'mixed';
  if (brack && salt) return 'mixed';

  if (fresh) return 'freshwater';
  if (brack) return 'brackish';
  if (salt) return 'saltwater';

  return 'saltwater'; // Default
}

