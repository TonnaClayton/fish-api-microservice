/**
 * FAO Area Mapping and Helper Functions
 * 
 * Ported from Lishka backend with all 156 countries and 29 FAO areas
 */

/**
 * FAO Major Fishing Areas
 * Complete list of FAO areas including inland waters (freshwater) and marine
 */
export const FAO_AREAS = {
  // INLAND WATERS (FRESHWATER - FAO 01-08)
  1: "Africa - Inland Waters",
  2: "Americas, North - Inland Waters",
  3: "Americas, South - Inland Waters",
  4: "Asia - Inland Waters",
  5: "Europe - Inland Waters",
  6: "Oceania - Inland Waters",
  7: "Former USSR area - Inland Waters",
  8: "Antarctica - Inland Waters",

  // ARCTIC (FAO 18)
  18: "Arctic Sea",

  // ATLANTIC OCEAN
  21: "Northwest Atlantic",
  27: "Northeast Atlantic",
  31: "Western Central Atlantic",
  34: "Eastern Central Atlantic",
  41: "Southwest Atlantic",
  47: "Southeast Atlantic",
  48: "Atlantic, Antarctic",

  // MEDITERRANEAN & BLACK SEA (FAO 37)
  37: "Mediterranean and Black Sea",

  // INDIAN OCEAN
  51: "Western Indian Ocean",
  57: "Eastern Indian Ocean",
  58: "Indian Ocean, Antarctic and Southern",

  // PACIFIC OCEAN - NORTH
  61: "Northwest Pacific",
  67: "Northeast Pacific",

  // PACIFIC OCEAN - CENTRAL & SOUTH
  71: "Western Central Pacific",
  77: "Eastern Central Pacific",
  81: "Southwest Pacific",
  87: "Southeast Pacific",
  88: "Pacific, Antarctic",
} as const;

/**
 * Country to FAO area mapping (156 countries)
 */
export const COUNTRY_TO_FAO_AREAS: Record<string, number[]> = {
  // MEDITERRANEAN & BLACK SEA
  MT: [37], // Malta
  ES: [27, 34, 37], // Spain
  FR: [27, 37], // France
  IT: [37], // Italy
  GR: [37], // Greece
  TR: [37, 51], // Turkey
  CY: [37], // Cyprus
  HR: [37], // Croatia
  SI: [37], // Slovenia
  AL: [37], // Albania
  ME: [37], // Montenegro
  BA: [37], // Bosnia
  MK: [37], // North Macedonia
  BG: [37], // Bulgaria
  RO: [37], // Romania
  UA: [37], // Ukraine
  GE: [37], // Georgia
  
  // EUROPE - ATLANTIC & NORTH SEA
  GB: [27], // United Kingdom
  IE: [27], // Ireland
  IS: [27], // Iceland
  NO: [27], // Norway
  SE: [27], // Sweden
  DK: [27], // Denmark
  DE: [27], // Germany
  NL: [27], // Netherlands
  BE: [27], // Belgium
  PT: [27, 34], // Portugal
  
  // WEST AFRICA - EASTERN CENTRAL ATLANTIC (FAO 34)
  MA: [34], // Morocco
  EH: [34], // Western Sahara
  MR: [34], // Mauritania
  SN: [34], // Senegal
  GM: [34], // Gambia
  GW: [34], // Guinea-Bissau
  GN: [34], // Guinea
  SL: [34], // Sierra Leone
  LR: [34], // Liberia
  CI: [34], // Côte d'Ivoire
  GH: [34], // Ghana
  TG: [34], // Togo
  BJ: [34], // Benin
  NG: [34], // Nigeria
  CM: [34], // Cameroon
  GQ: [34], // Equatorial Guinea
  GA: [34], // Gabon
  CG: [34], // Congo
  CD: [34], // DR Congo
  AO: [34, 47], // Angola
  
  // SOUTH AFRICA - SOUTHEAST ATLANTIC (FAO 47)
  NA: [47], // Namibia
  ZA: [34, 47, 51], // South Africa
  
  // EAST AFRICA - WESTERN INDIAN OCEAN (FAO 51)
  EG: [37, 51], // Egypt
  SD: [51], // Sudan
  ER: [51], // Eritrea
  DJ: [51], // Djibouti
  SO: [51], // Somalia
  KE: [51], // Kenya
  TZ: [51], // Tanzania
  MZ: [47, 51], // Mozambique
  MG: [51], // Madagascar
  MU: [51], // Mauritius
  SC: [51], // Seychelles
  KM: [51], // Comoros
  RE: [51], // Réunion
  YT: [51], // Mayotte
  
  // MIDDLE EAST - WESTERN INDIAN OCEAN
  SA: [51], // Saudi Arabia
  YE: [51], // Yemen
  OM: [51], // Oman
  AE: [51], // UAE
  QA: [51], // Qatar
  BH: [51], // Bahrain
  KW: [51], // Kuwait
  IQ: [51], // Iraq
  IR: [51], // Iran
  
  // SOUTH ASIA - EASTERN INDIAN OCEAN (FAO 57)
  PK: [51], // Pakistan
  IN: [51, 57], // India
  LK: [57], // Sri Lanka
  MV: [57], // Maldives
  BD: [57], // Bangladesh
  MM: [57, 71], // Myanmar
  
  // SOUTHEAST ASIA - EASTERN INDIAN & WESTERN CENTRAL PACIFIC
  TH: [57, 71], // Thailand
  KH: [71], // Cambodia
  VN: [71], // Vietnam
  MY: [57, 71], // Malaysia
  SG: [71], // Singapore
  ID: [57, 71], // Indonesia
  BN: [71], // Brunei
  PH: [71], // Philippines
  TL: [57], // Timor-Leste
  
  // EAST ASIA - NORTHWEST PACIFIC (FAO 61)
  CN: [61], // China
  TW: [61], // Taiwan
  KR: [61], // South Korea
  KP: [61], // North Korea
  JP: [61], // Japan
  RU: [18, 27, 61, 67], // Russia (Arctic, Atlantic, Pacific)
  
  // OCEANIA - SOUTHWEST PACIFIC (FAO 81)
  AU: [57, 71, 81], // Australia
  NZ: [81], // New Zealand
  PG: [71, 81], // Papua New Guinea
  FJ: [71], // Fiji
  SB: [71], // Solomon Islands
  VU: [71], // Vanuatu
  NC: [81], // New Caledonia
  PF: [77, 87], // French Polynesia
  WS: [71], // Samoa
  TO: [71], // Tonga
  KI: [71, 77], // Kiribati
  TV: [71], // Tuvalu
  NR: [71], // Nauru
  PW: [71], // Palau
  MH: [71], // Marshall Islands
  FM: [71], // Micronesia
  
  // NORTH AMERICA - NORTHWEST & NORTHEAST ATLANTIC, NORTHEAST PACIFIC
  US: [21, 31, 67, 77, 87], // United States
  CA: [21, 67], // Canada
  MX: [31, 77, 87], // Mexico
  GL: [21, 27], // Greenland
  BM: [31], // Bermuda
  
  // CENTRAL AMERICA & CARIBBEAN - WESTERN CENTRAL ATLANTIC (FAO 31)
  BS: [31], // Bahamas
  CU: [31], // Cuba
  JM: [31], // Jamaica
  HT: [31], // Haiti
  DO: [31], // Dominican Republic
  PR: [31], // Puerto Rico
  TT: [31], // Trinidad and Tobago
  BB: [31], // Barbados
  LC: [31], // Saint Lucia
  VC: [31], // Saint Vincent
  GD: [31], // Grenada
  AG: [31], // Antigua and Barbuda
  DM: [31], // Dominica
  KN: [31], // Saint Kitts and Nevis
  BZ: [31], // Belize
  GT: [31, 77], // Guatemala
  HN: [31], // Honduras
  NI: [31, 77], // Nicaragua
  CR: [31, 77], // Costa Rica
  PA: [31, 77, 87], // Panama
  
  // SOUTH AMERICA - SOUTHWEST ATLANTIC & SOUTHEAST PACIFIC
  VE: [31], // Venezuela
  GY: [31], // Guyana
  SR: [31], // Suriname
  GF: [31], // French Guiana
  BR: [31, 41], // Brazil
  UY: [41], // Uruguay
  AR: [41], // Argentina
  CL: [87], // Chile
  PE: [87], // Peru
  EC: [77, 87], // Ecuador
  CO: [77, 87], // Colombia
};

/**
 * Get FAO area code from coordinates
 */
export function getFAOAreaFromCoordinates(
  lat: number,
  lon: number,
  waterType?: 'saltwater' | 'freshwater' | 'brackish' | 'mixed'
): number | null {
  // FRESHWATER DETECTION (if specified)
  if (waterType === 'freshwater') {
    // Africa inland waters
    if (lat >= -35 && lat <= 37 && lon >= -17 && lon <= 51) return 1;
    
    // Americas North inland waters
    if (lat >= 25 && lat <= 75 && lon >= -170 && lon <= -50) return 2;
    
    // Americas South inland waters
    if (lat >= -55 && lat <= 12 && lon >= -81 && lon <= -34) return 3;
    
    // Asia inland waters
    if (lat >= -10 && lat <= 55 && lon >= 40 && lon <= 150) return 4;
    
    // Europe inland waters
    if (lat >= 35 && lat <= 71 && lon >= -10 && lon <= 40) return 5;
    
    // Oceania inland waters
    if (lat >= -45 && lat <= -10 && lon >= 110 && lon <= 180) return 6;
    
    // Former USSR inland waters
    if (lat >= 35 && lat <= 75 && lon >= 40 && lon <= 180) return 7;
    
    return null;
  }

  // MARINE WATERS (default behavior)
  
  // Mediterranean and Black Sea (FAO 37)
  if (lat >= 30 && lat <= 47 && lon >= -6 && lon <= 42) return 37;

  // Atlantic Ocean
  if (lon >= -98 && lon <= 20) {
    if (lat >= 36 && lat <= 72 && lon >= -44 && lon <= 20) return 27; // Northeast Atlantic
    if (lat >= 5 && lat <= 30 && lon >= -98 && lon <= -60) return 31; // Western Central Atlantic (Caribbean, Gulf)
    if (lat >= 30 && lat <= 72 && lon >= -98 && lon <= -35) return 21; // Northwest Atlantic
    if (lat >= 5 && lat <= 36 && lon >= -20 && lon <= 20) return 34; // Eastern Central Atlantic
    if (lat >= -55 && lat <= 5 && lon >= -70 && lon <= -20) return 41; // Southwest Atlantic
    if (lat >= -50 && lat <= 5 && lon >= -20 && lon <= 20) return 47; // Southeast Atlantic
    if (lat >= -90 && lat <= -50) return 48; // Antarctic Atlantic
  }

  // Indian Ocean
  if (lon >= 20 && lon <= 80 && lat >= -50 && lat <= 30) return 51; // Western Indian Ocean
  if (lon >= 80 && lon <= 147 && lat >= -50 && lat <= 30) return 57; // Eastern Indian Ocean
  if (lat >= -90 && lat <= -50 && lon >= 20 && lon <= 147) return 58; // Antarctic Indian Ocean

  // Pacific Ocean
  if (lon >= 100 || lon <= -70) {
    if (lat >= 20 && lat <= 66 && ((lon >= 100 && lon <= 180) || (lon >= -180 && lon <= -130)))
      return 61; // Northwest Pacific
    if (lat >= 30 && lat <= 66 && lon >= -180 && lon <= -100) return 67; // Northeast Pacific
    if (lat >= -10 && lat <= 20 && ((lon >= 100 && lon <= 180) || (lon >= -180 && lon <= -130)))
      return 71; // Western Central Pacific
    if (lat >= 0 && lat <= 30 && lon >= -180 && lon <= -70) return 77; // Eastern Central Pacific
    if (lat >= -55 && lat <= -10 && ((lon >= 130 && lon <= 180) || (lon >= -180 && lon <= -130)))
      return 81; // Southwest Pacific
    if (lat >= -55 && lat <= 0 && lon >= -180 && lon <= -70) return 87; // Southeast Pacific
    if (lat >= -90 && lat <= -50) {
      if (lon >= 147 || lon <= -70) return 88; // Antarctic Pacific
    }
  }

  // Arctic
  if (lat >= 66) return 18;

  return null;
}

/**
 * Get FAO areas for a country code
 */
export function getFAOAreasForCountry(countryCode: string): number[] {
  return COUNTRY_TO_FAO_AREAS[countryCode.toUpperCase()] || [];
}

/**
 * Get FAO area name
 */
export function getFAOAreaName(areaCode: number): string | undefined {
  return FAO_AREAS[areaCode as keyof typeof FAO_AREAS];
}

/**
 * Check if country is supported
 */
export function isCountrySupported(countryCode: string): boolean {
  return countryCode.toUpperCase() in COUNTRY_TO_FAO_AREAS;
}

/**
 * Get all supported country codes
 */
export function getSupportedCountryCodes(): string[] {
  return Object.keys(COUNTRY_TO_FAO_AREAS);
}

/**
 * Get country code from country name (simple mapping)
 */
export function getCountryCode(countryName: string): string | null {
  const nameToCode: Record<string, string> = {
    malta: 'MT',
    spain: 'ES',
    'united states': 'US',
    'united kingdom': 'GB',
    france: 'FR',
    italy: 'IT',
    greece: 'GR',
    turkey: 'TR',
    // Add more as needed
  };

  return nameToCode[countryName.toLowerCase()] || null;
}

