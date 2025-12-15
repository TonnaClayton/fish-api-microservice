/**
 * POST /v1/validate
 * Validate if a fish species exists in a given location
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getItem, TABLES } from '../../utils/dynamodb';
import { successResponse, errorResponse, notFoundResponse, serverErrorResponse } from '../../utils/response';
import { FishSpecies } from '../../types/fish';
import { ValidationRequest } from '../../types/api';
import { validateFishInLocation } from '../../utils/validation';
import { getFAOAreaFromCoordinates, getFAOAreasForCountry } from '../../utils/fao-mapping';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return errorResponse('Request body is required', 400);
    }

    const body: ValidationRequest = JSON.parse(event.body);

    if (!body.scientific_name) {
      return errorResponse('scientific_name is required', 400);
    }

    // Get species from DynamoDB
    const species = await getItem<FishSpecies>(TABLES.SPECIES, {
      scientific_name: body.scientific_name,
    });

    if (!species) {
      return notFoundResponse(`Species "${body.scientific_name}"`);
    }

    // Determine FAO area from coordinates if provided
    let faoArea = body.fao_area;
    if (!faoArea && body.coordinates) {
      faoArea = getFAOAreaFromCoordinates(
        body.coordinates.lat,
        body.coordinates.lon,
        body.water_type
      ) || undefined;
    }

    // Get FAO areas for country if provided
    let countryFAOAreas: number[] = [];
    if (body.country_code) {
      countryFAOAreas = getFAOAreasForCountry(body.country_code);
    }

    // Validate fish in location
    const validation = validateFishInLocation(
      species,
      body.country_code,
      faoArea
    );

    // Add detected FAO area info
    const response = {
      ...validation,
      detected_fao_area: faoArea,
      country_fao_areas: countryFAOAreas,
      species: {
        scientific_name: species.scientific_name,
        common_name: species.common_name,
        water_type: species.water_type,
      },
    };

    return successResponse(response);
  } catch (error) {
    console.error('Error in validate:', error);
    return serverErrorResponse(error);
  }
};

