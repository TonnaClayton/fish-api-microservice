import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

/**
 * Health check endpoint
 * GET /v1/health
 */
export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  const response = {
    status: 'healthy',
    service: 'Fish API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    stage: process.env.STAGE || 'dev',
    region: process.env.AWS_REGION || 'unknown',
  };

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: JSON.stringify(response),
  };
};

