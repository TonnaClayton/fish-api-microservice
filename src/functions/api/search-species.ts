/**
 * GET /v1/species?country=X&fao_area=Y&water_type=Z&limit=50
 * Search fish species with filters
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { queryItems, scanTable, TABLES } from '../../utils/dynamodb';
import { successResponse, errorResponse, serverErrorResponse } from '../../utils/response';
import { FishSpeciesSimplified } from '../../types/fish';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const params = event.queryStringParameters || {};
    
    const country = params.country?.toUpperCase();
    const faoArea = params.fao_area ? parseInt(params.fao_area) : undefined;
    const waterType = params.water_type;
    const family = params.family;
    const limit = params.limit ? parseInt(params.limit) : 50;
    const offset = params.offset ? parseInt(params.offset) : 0;

    // Validate limit
    if (limit > 1000) {
      return errorResponse('Limit cannot exceed 1000', 400);
    }

    let results: FishSpeciesSimplified[] = [];
    let lastEvaluatedKey: Record<string, any> | undefined;

    // Query by country (most efficient)
    if (country) {
      console.log(`Querying fish by country: ${country}, limit: ${limit}, offset: ${offset}`);
      const fetchLimit = offset + limit;
      const result = await queryItems<FishSpeciesSimplified>(
        TABLES.COUNTRY,
        'country_code = :country',
        { ':country': country },
        fetchLimit
      );
      results = result.items.slice(offset, offset + limit);
      lastEvaluatedKey = result.lastEvaluatedKey;
    }
    // Query by FAO area
    else if (faoArea) {
      console.log(`Querying fish by FAO area: ${faoArea}, limit: ${limit}, offset: ${offset}`);
      const fetchLimit = offset + limit;
      const result = await queryItems<FishSpeciesSimplified>(
        TABLES.FAO,
        'fao_area = :fao',
        { ':fao': faoArea },
        fetchLimit
      );
      results = result.items.slice(offset, offset + limit);
      lastEvaluatedKey = result.lastEvaluatedKey;
    }
    // Scan with filters (less efficient, use with caution)
    else {
      console.log('Scanning species table with filters');
      
      let filterExpression: string | undefined;
      let expressionValues: Record<string, any> | undefined;

      if (waterType) {
        filterExpression = 'water_type = :waterType';
        expressionValues = { ':waterType': waterType };
      }

      if (family) {
        if (filterExpression) {
          filterExpression += ' AND family = :family';
          expressionValues![':family'] = family;
        } else {
          filterExpression = 'family = :family';
          expressionValues = { ':family': family };
        }
      }

      const fetchLimit = offset + limit;
      const result = await scanTable<FishSpeciesSimplified>(
        TABLES.SPECIES,
        filterExpression,
        expressionValues,
        fetchLimit
      );
      results = result.items.slice(offset, offset + limit);
      lastEvaluatedKey = result.lastEvaluatedKey;
    }

    // Additional client-side filtering if needed
    if (waterType && (country || faoArea)) {
      results = results.filter((fish) => fish.water_type === waterType);
    }

    if (family && (country || faoArea)) {
      results = results.filter(
        (fish) => fish.family?.toLowerCase() === family.toLowerCase()
      );
    }

    const response: any = {
      count: results.length,
      offset,
      limit,
      has_more: lastEvaluatedKey !== undefined || results.length === limit,
      species: results,
    };

    // Add query context
    if (country) response.country = country;
    if (faoArea) response.fao_area = faoArea;
    if (waterType) response.water_type = waterType;
    if (family) response.family = family;

    return successResponse(response, 200);
  } catch (error) {
    console.error('Error in searchSpecies:', error);
    return serverErrorResponse(error);
  }
};

