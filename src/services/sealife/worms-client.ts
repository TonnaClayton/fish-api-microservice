/**
 * WoRMS (World Register of Marine Species) API Client
 * 
 * API Documentation: https://www.marinespecies.org/rest/
 */

import https from 'https';

const WORMS_API_BASE = 'https://www.marinespecies.org/rest';

export interface WoRMSSpecies {
  AphiaID: number;
  url: string;
  scientificname: string;
  authority: string;
  status: string;
  rank: string;
  valid_AphiaID: number;
  valid_name: string;
  valid_authority: string;
  kingdom: string;
  phylum: string;
  class: string;
  order: string | null;
  family: string | null;
  genus: string | null;
  isMarine: number;
  isBrackish: number | null;
  isFreshwater: number;
  isTerrestrial: number;
  modified: string;
}

export interface WoRMSDistribution {
  AphiaID: number;
  locationID: string;
  location: string;
  higherGeography: string;
  higherGeographyID: string;
  locality: string | null;
  qualityStatus: string;
  recordStatus: string;
  typeStatus: string | null;
}

export class WoRMSClient {
  private baseUrl = WORMS_API_BASE;
  private requestTimeout = 10000; // 10 seconds

  /**
   * Make HTTP request to WoRMS API
   */
  private async makeRequest<T>(endpoint: string): Promise<T> {
    const url = `${this.baseUrl}/${endpoint}`;
    
    return new Promise((resolve, reject) => {
      const req = https.get(url, { timeout: this.requestTimeout }, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed as T);
          } catch (e) {
            reject(new Error(`Failed to parse JSON: ${e}`));
          }
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
    });
  }

  /**
   * Get species by scientific name
   */
  async getSpecies(scientificName: string): Promise<WoRMSSpecies | null> {
    try {
      const encoded = encodeURIComponent(scientificName);
      const results = await this.makeRequest<WoRMSSpecies[]>(
        `AphiaRecordsByName/${encoded}?like=false&marine_only=true`
      );
      
      if (!results || results.length === 0) {
        return null;
      }
      
      // Return the first accepted result
      const accepted = results.find(r => r.status === 'accepted');
      return accepted || results[0];
    } catch (error) {
      console.error(`Error fetching species ${scientificName}:`, error);
      return null;
    }
  }

  /**
   * Make POST request to WoRMS API
   */
  private async makePostRequest<T>(endpoint: string, body: any): Promise<T> {
    const url = `${this.baseUrl}/${endpoint}`;
    const bodyString = JSON.stringify(body);
    
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const options = {
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyString),
        },
        timeout: this.requestTimeout,
      };
      
      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as T);
          } catch (e) {
            reject(new Error(`Failed to parse JSON: ${e}`));
          }
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.write(bodyString);
      req.end();
    });
  }

  /**
   * Get multiple species by scientific names (batch lookup)
   */
  async getSpeciesBatch(scientificNames: string[]): Promise<Map<string, WoRMSSpecies>> {
    const results = new Map<string, WoRMSSpecies>();
    
    // WoRMS batch endpoint
    try {
      const data = await this.makePostRequest<any[]>(
        'AphiaRecordsByMatchNames',
        { scientificnames: scientificNames }
      );
      
      // Process results
      if (Array.isArray(data)) {
        data.forEach((batch, index) => {
          if (Array.isArray(batch) && batch.length > 0) {
            const species = batch.find((s: WoRMSSpecies) => s.status === 'accepted') || batch[0];
            if (species && scientificNames[index]) {
              results.set(scientificNames[index], species);
            }
          }
        });
      }
    } catch (error) {
      console.error('Error in batch lookup, falling back to individual requests:', error);
      
      // Fallback to individual requests
      for (const name of scientificNames) {
        const species = await this.getSpecies(name);
        if (species) {
          results.set(name, species);
        }
        // Rate limiting: small delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return results;
  }

  /**
   * Get distribution data for a species
   */
  async getDistribution(aphiaId: number): Promise<WoRMSDistribution[]> {
    try {
      return await this.makeRequest<WoRMSDistribution[]>(
        `AphiaDistributionsByAphiaID/${aphiaId}`
      );
    } catch (error) {
      console.error(`Error fetching distribution for ${aphiaId}:`, error);
      return [];
    }
  }

  /**
   * Get all children taxa of Cephalopoda (AphiaID: 11707)
   */
  async getCephalopodaChildren(): Promise<WoRMSSpecies[]> {
    try {
      return await this.makeRequest<WoRMSSpecies[]>(
        'AphiaChildrenByAphiaID/11707'
      );
    } catch (error) {
      console.error('Error fetching Cephalopoda children:', error);
      return [];
    }
  }

  /**
   * Recursively fetch all species-level cephalopods from WoRMS
   * Starting from Cephalopoda class (AphiaID: 11707)
   * 
   * @param aphiaId - Starting taxon ID (default: 11707 for Cephalopoda)
   * @param maxDepth - Maximum recursion depth (default: 10)
   * @param delay - Delay between requests in ms (default: 100ms for rate limiting)
   * @param limit - Optional limit to stop early once we have enough species (for testing)
   * @returns Array of all species-level cephalopods (or limited if limit specified)
   */
  async getAllCephalopodSpecies(
    aphiaId: number = 11707,
    maxDepth: number = 10,
    delay: number = 100,
    limit?: number
  ): Promise<WoRMSSpecies[]> {
    const allSpecies: WoRMSSpecies[] = [];
    const visited = new Set<number>();
    const client = this; // Capture this context
    
    async function traverse(currentAphiaId: number, depth: number): Promise<void> {
      // Stop early if we have enough species
      if (limit && allSpecies.length >= limit) {
        return;
      }
      
      if (depth > maxDepth || visited.has(currentAphiaId)) {
        return;
      }
      
      visited.add(currentAphiaId);
      
      try {
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, delay));
        
        // Show progress for deeper levels
        if (depth > 0 && depth <= 3) {
          process.stdout.write(`\r   🔍 Traversing depth ${depth}... Found: ${allSpecies.length}${limit ? `/${limit}` : ''} species`);
        }
        
        const children = await client.makeRequest<WoRMSSpecies[]>(
          `AphiaChildrenByAphiaID/${currentAphiaId}?marine_only=true`
        );
        
        if (!Array.isArray(children) || children.length === 0) {
          return;
        }
        
        for (const child of children) {
          // Stop early if we have enough species
          if (limit && allSpecies.length >= limit) {
            process.stdout.write(`\r   ✅ Found ${allSpecies.length} species (limit reached)\n`);
            return;
          }
          
          // If it's a species-level record and accepted, add it
          if (child.rank === 'Species' && child.status === 'accepted') {
            allSpecies.push(child);
            
            // Show progress for each new species found
            if (limit) {
              process.stdout.write(`\r   🐙 Found: ${allSpecies.length}/${limit} - ${child.scientificname}`);
            } else if (allSpecies.length % 10 === 0) {
              process.stdout.write(`\r   🐙 Found: ${allSpecies.length} species...`);
            }
            
            // Stop early if we have enough species
            if (limit && allSpecies.length >= limit) {
              process.stdout.write(`\r   ✅ Found ${allSpecies.length} species (limit reached)\n`);
              return;
            }
          }
          // Otherwise, recursively traverse children
          else if (child.rank !== 'Species' && child.AphiaID) {
            await traverse(child.AphiaID, depth + 1);
          }
        }
      } catch (error) {
        // Silently handle errors (empty responses, rate limits, etc.)
        // Only log if it's not a JSON parse error (which is common for empty responses)
        if (!(error instanceof Error && error.message.includes('JSON'))) {
          // Don't spam errors, only show occasionally
          if (visited.size % 50 === 0) {
            process.stdout.write(`\r   ⚠️  Some API errors encountered (continuing...) - Found: ${allSpecies.length} species`);
          }
        }
        // Continue with other branches even if one fails
      }
    }
    
    await traverse(aphiaId, 0);
    
    // Deduplicate by AphiaID
    const uniqueSpecies = new Map<number, WoRMSSpecies>();
    for (const species of allSpecies) {
      if (!uniqueSpecies.has(species.AphiaID)) {
        uniqueSpecies.set(species.AphiaID, species);
      }
    }
    
    const result = Array.from(uniqueSpecies.values());
    
    // Apply limit after deduplication (in case we got duplicates)
    if (limit && result.length > limit) {
      return result.slice(0, limit);
    }
    
    return result;
  }

  /**
   * Search for species by genus
   */
  async searchByGenus(genus: string): Promise<WoRMSSpecies[]> {
    try {
      const encoded = encodeURIComponent(genus);
      return await this.makeRequest<WoRMSSpecies[]>(
        `AphiaRecordsByName/${encoded}?like=true&marine_only=true`
      );
    } catch (error) {
      console.error(`Error searching genus ${genus}:`, error);
      return [];
    }
  }
}

