/**
 * WoRMS Distribution Data Parser
 * 
 * Parses WoRMS distribution data to extract country codes and FAO areas
 */

import { WoRMSDistribution } from '../services/sealife/worms-client';
import { getFAOAreasForCountry } from './fao-mapping';

/**
 * Map WoRMS location strings to ISO country codes
 * This is approximate - WoRMS uses location names, not country codes
 */
function mapLocationToCountryCode(location: string, higherGeography?: string): string[] {
  if (!location && !higherGeography) return [];
  
  const locationLower = (location || '').toLowerCase();
  const geographyLower = (higherGeography || '').toLowerCase();
  const combined = `${locationLower} ${geographyLower}`;
  
  const countryCodes = new Set<string>();
  
  // Mediterranean Sea locations
  if (combined.includes('mediterranean') || combined.includes('mediterraneo')) {
    // Mediterranean countries
    ['MT', 'ES', 'FR', 'IT', 'GR', 'TR', 'CY', 'HR', 'SI', 'AL', 'ME', 'BA', 'MK', 'BG', 'RO', 'UA', 'GE', 'EG', 'DZ', 'TN', 'LY', 'MA'].forEach(code => countryCodes.add(code));
  }
  
  // Atlantic locations
  if (combined.includes('atlantic')) {
    if (combined.includes('eastern atlantic') || combined.includes('northeast atlantic')) {
      ['GB', 'IE', 'IS', 'NO', 'SE', 'DK', 'DE', 'NL', 'BE', 'PT', 'ES', 'FR'].forEach(code => countryCodes.add(code));
    }
    if (combined.includes('western atlantic') || combined.includes('northwest atlantic')) {
      ['US', 'CA', 'MX'].forEach(code => countryCodes.add(code));
    }
    if (combined.includes('central atlantic') || combined.includes('eastern central atlantic')) {
      ['MA', 'MR', 'SN', 'GM', 'GW', 'GN', 'SL', 'LR', 'CI', 'GH', 'TG', 'BJ', 'NG', 'CM', 'GQ', 'GA', 'CG', 'CD', 'AO'].forEach(code => countryCodes.add(code));
    }
  }
  
  // Indian Ocean locations
  if (combined.includes('indian ocean')) {
    if (combined.includes('western indian ocean')) {
      ['EG', 'SD', 'ER', 'DJ', 'SO', 'KE', 'TZ', 'MZ', 'MG', 'MU', 'SC', 'KM', 'RE', 'YT', 'SA', 'YE', 'OM', 'AE', 'QA'].forEach(code => countryCodes.add(code));
    }
    if (combined.includes('eastern indian ocean')) {
      ['IN', 'BD', 'MM', 'TH', 'MY', 'SG', 'ID'].forEach(code => countryCodes.add(code));
    }
  }
  
  // Pacific locations
  if (combined.includes('pacific')) {
    if (combined.includes('western pacific') || combined.includes('northwest pacific')) {
      ['CN', 'JP', 'KR', 'TW', 'PH', 'VN', 'TH', 'MY', 'SG', 'ID'].forEach(code => countryCodes.add(code));
    }
    if (combined.includes('eastern pacific') || combined.includes('northeast pacific')) {
      ['US', 'CA', 'MX', 'GT', 'SV', 'HN', 'NI', 'CR', 'PA', 'CO', 'EC', 'PE', 'CL'].forEach(code => countryCodes.add(code));
    }
  }
  
  // Specific country mentions in location strings
  const countryMappings: Record<string, string[]> = {
    'malta': ['MT'],
    'spain': ['ES'],
    'france': ['FR'],
    'italy': ['IT'],
    'greece': ['GR'],
    'turkey': ['TR'],
    'cyprus': ['CY'],
    'croatia': ['HR'],
    'portugal': ['PT'],
    'united kingdom': ['GB'],
    'uk': ['GB'],
    'ireland': ['IE'],
    'norway': ['NO'],
    'sweden': ['SE'],
    'denmark': ['DK'],
    'germany': ['DE'],
    'netherlands': ['NL'],
    'belgium': ['BE'],
    'morocco': ['MA'],
    'algeria': ['DZ'],
    'tunisia': ['TN'],
    'libya': ['LY'],
    'egypt': ['EG'],
    'japan': ['JP'],
    'china': ['CN'],
    'australia': ['AU'],
    'new zealand': ['NZ'],
    'south africa': ['ZA'],
    'brazil': ['BR'],
    'argentina': ['AR'],
    'chile': ['CL'],
    'united states': ['US'],
    'usa': ['US'],
    'canada': ['CA'],
    'mexico': ['MX'],
  };
  
  for (const [key, codes] of Object.entries(countryMappings)) {
    if (combined.includes(key)) {
      codes.forEach(code => countryCodes.add(code));
    }
  }
  
  return Array.from(countryCodes);
}

/**
 * Parse WoRMS distribution data to extract country codes and FAO areas
 */
export function parseWoRMSDistribution(distributions: WoRMSDistribution[]): {
  countries: string[];
  fao_areas: number[];
} {
  const countryCodes = new Set<string>();
  const faoAreas = new Set<number>();
  
  if (!distributions || distributions.length === 0) {
    return { countries: [], fao_areas: [] };
  }
  
  for (const dist of distributions) {
    // Skip invalid or poor quality records
    if (dist.qualityStatus === 'unreliable' || dist.recordStatus === 'deleted') {
      continue;
    }
    
    // Extract country codes from location (handle missing fields)
    const location = dist.location || '';
    const higherGeography = dist.higherGeography || '';
    
    if (!location && !higherGeography) {
      continue; // Skip if no location data
    }
    
    const codes = mapLocationToCountryCode(location, higherGeography);
    codes.forEach(code => countryCodes.add(code));
    
    // Get FAO areas for each country
    codes.forEach(code => {
      const areas = getFAOAreasForCountry(code);
      areas.forEach(area => faoAreas.add(area));
    });
  }
  
  return {
    countries: Array.from(countryCodes).sort(),
    fao_areas: Array.from(faoAreas).sort((a, b) => a - b),
  };
}

