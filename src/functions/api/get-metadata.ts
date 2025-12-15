/**
 * GET /v1/metadata
 * Get API metadata, version, and sync information
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getItem, TABLES } from '../../utils/dynamodb';
import { successResponse, serverErrorResponse } from '../../utils/response';
import { SyncMetadata } from '../../types/fish';
import { getSupportedCountryCodes, FAO_AREAS } from '../../utils/fao-mapping';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    // Get latest sync metadata
    const syncMetadata = await getItem<SyncMetadata>(TABLES.METADATA, {
      sync_id: 'latest',
    });

    const response = {
      service: 'Fish API',
      version: '1.0.0',
      data_source: 'FishBase via Hugging Face',
      license: 'CC BY-NC 3.0',
      
      // Coverage
      supported_countries: getSupportedCountryCodes().length,
      supported_fao_areas: Object.keys(FAO_AREAS).length,
      
      // Last sync info
      last_sync: syncMetadata
        ? {
            version: syncMetadata.version,
            time: syncMetadata.last_sync_time,
            total_species: syncMetadata.total_species,
            status: syncMetadata.status,
            duration_seconds: syncMetadata.sync_duration_seconds,
          }
        : {
            status: 'No sync performed yet',
          },
      
      // API info
      endpoints: [
        'GET /v1/health',
        'GET /v1/species/{scientificName}',
        'GET /v1/species?country=X&fao_area=Y',
        'POST /v1/validate',
        'GET /v1/countries/{code}/species',
        'GET /v1/fao-areas/{code}/species',
        'GET /v1/metadata',
      ],
    };

    return successResponse(response);
  } catch (error) {
    console.error('Error in getMetadata:', error);
    return serverErrorResponse(error);
  }
};

