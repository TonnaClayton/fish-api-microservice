/**
 * GET /v1/species/{scientificName}
 * Get a single fish species by scientific name
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getItem, TABLES } from '../../utils/dynamodb';
import { successResponse, notFoundResponse, serverErrorResponse } from '../../utils/response';
import { FishSpecies } from '../../types/fish';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const scientificName = event.pathParameters?.scientificName;

    if (!scientificName) {
      return notFoundResponse('Scientific name');
    }

    // Decode URI component (handle spaces in names)
    const decodedName = decodeURIComponent(scientificName);

    console.log(`Fetching species: ${decodedName}`);

    // Get species from DynamoDB
    const species = await getItem<FishSpecies>(TABLES.SPECIES, {
      scientific_name: decodedName,
    });

    if (!species) {
      return notFoundResponse(`Species "${decodedName}"`);
    }

    return successResponse(species);
  } catch (error) {
    console.error('Error in getSpecies:', error);
    return serverErrorResponse(error);
  }
};

