/**
 * GET /v1/fao-areas/{areaCode}/species
 * Get all fish species for a specific FAO fishing area
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { queryItems, TABLES } from '../../utils/dynamodb';
import { successResponse, errorResponse, serverErrorResponse } from '../../utils/response';
import { FishSpeciesSimplified } from '../../types/fish';
import { getFAOAreaName } from '../../utils/fao-mapping';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const areaCodeParam = event.pathParameters?.areaCode;

    if (!areaCodeParam) {
      return errorResponse('FAO area code is required', 400);
    }

    const areaCode = parseInt(areaCodeParam);

    if (isNaN(areaCode)) {
      return errorResponse('FAO area code must be a number', 400);
    }

    const areaName = getFAOAreaName(areaCode);
    if (!areaName) {
      return errorResponse(`FAO area code "${areaCode}" is not valid`, 400);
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

    console.log(`Fetching species for FAO area: ${areaCode} (${areaName}), limit: ${limit}, offset: ${offset}`);

    // For offset-based pagination, fetch offset + limit items and slice
    const fetchLimit = offset + limit;

    // Query species by FAO area
    const result = await queryItems<FishSpeciesSimplified>(
      TABLES.FAO,
      'fao_area = :fao',
      { ':fao': areaCode },
      fetchLimit
    );

    // Slice results based on offset
    const species = result.items.slice(offset, offset + limit);

    const response = {
      fao_area: areaCode,
      fao_name: areaName,
      count: species.length,
      total: result.items.length,
      offset,
      limit,
      has_more: result.lastEvaluatedKey !== undefined || species.length === limit,
      species,
    };

    return successResponse(response);
  } catch (error) {
    console.error('Error in getByFAO:', error);
    return serverErrorResponse(error);
  }
};

