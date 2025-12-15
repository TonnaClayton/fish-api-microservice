/**
 * GET /v1/countries/{countryCode}/species
 * Get all fish species for a specific country
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { queryItems, TABLES } from '../../utils/dynamodb';
import { successResponse, errorResponse, serverErrorResponse } from '../../utils/response';
import { FishSpeciesSimplified } from '../../types/fish';
import { getFAOAreasForCountry, isCountrySupported } from '../../utils/fao-mapping';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const countryCode = event.pathParameters?.countryCode?.toUpperCase();

    if (!countryCode) {
      return errorResponse('Country code is required', 400);
    }

    if (!isCountrySupported(countryCode)) {
      return errorResponse(`Country code "${countryCode}" is not supported`, 400);
    }

    const limit = event.queryStringParameters?.limit
      ? parseInt(event.queryStringParameters.limit)
      : 100;

    const offset = event.queryStringParameters?.offset
      ? parseInt(event.queryStringParameters.offset)
      : 0;

    if (limit > 1000) {
      return errorResponse('Limit cannot exceed 1000', 400);
    }

    console.log(`Fetching species for country: ${countryCode}, limit: ${limit}, offset: ${offset}`);

    // For offset-based pagination, we need to fetch offset + limit items
    // and then slice the results (not ideal for large offsets, but works)
    const fetchLimit = offset + limit;

    // Query species by country
    const result = await queryItems<FishSpeciesSimplified>(
      TABLES.COUNTRY,
      'country_code = :country',
      { ':country': countryCode },
      fetchLimit
    );

    // Slice results based on offset
    const species = result.items.slice(offset, offset + limit);

    // Get FAO areas for this country
    const faoAreas = getFAOAreasForCountry(countryCode);

    const response = {
      country_code: countryCode,
      fao_areas: faoAreas,
      count: species.length,
      total: result.items.length, // Total retrieved (may be partial if hit limit)
      offset,
      limit,
      has_more: result.lastEvaluatedKey !== undefined || species.length === limit,
      species,
    };

    return successResponse(response);
  } catch (error) {
    console.error('Error in getByCountry:', error);
    return serverErrorResponse(error);
  }
};

