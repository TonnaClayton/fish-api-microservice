/**
 * API Response Helpers
 */

import { APIResponse } from '../types/api';

export function successResponse<T>(
  data: T,
  statusCode: number = 200,
  count?: number
): {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
} {
  const response: APIResponse<T> = {
    success: true,
    data,
  };

  if (count !== undefined) {
    response.count = count;
  }

  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': 'true',
      'Cache-Control': 'public, max-age=300', // Cache for 5 minutes
    },
    body: JSON.stringify(response),
  };
}

export function errorResponse(
  error: string,
  statusCode: number = 400,
  details?: any
): {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
} {
  const response: APIResponse = {
    success: false,
    error,
  };

  console.error('API Error:', { error, statusCode, details });

  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': 'true',
    },
    body: JSON.stringify(response),
  };
}

export function notFoundResponse(resource: string = 'Resource') {
  return errorResponse(`${resource} not found`, 404);
}

export function serverErrorResponse(error: any) {
  const message =
    error instanceof Error ? error.message : 'Internal server error';
  return errorResponse(message, 500, error);
}

