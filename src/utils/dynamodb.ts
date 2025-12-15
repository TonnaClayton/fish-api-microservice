/**
 * DynamoDB Client and Helpers
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  BatchWriteCommand,
} from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
export const dynamodb = DynamoDBDocumentClient.from(client);

// Table names from environment
export const TABLES = {
  SPECIES: process.env.DYNAMODB_TABLE_SPECIES!,
  COUNTRY: process.env.DYNAMODB_TABLE_COUNTRY!,
  FAO: process.env.DYNAMODB_TABLE_FAO!,
  METADATA: process.env.DYNAMODB_TABLE_METADATA!,
};

/**
 * Get single item by primary key
 */
export async function getItem<T>(
  tableName: string,
  key: Record<string, any>
): Promise<T | null> {
  try {
    const result = await dynamodb.send(
      new GetCommand({
        TableName: tableName,
        Key: key,
      })
    );

    return (result.Item as T) || null;
  } catch (error) {
    console.error('DynamoDB GetItem Error:', error);
    throw error;
  }
}

/**
 * Put single item
 */
export async function putItem(
  tableName: string,
  item: Record<string, any>
): Promise<void> {
  try {
    await dynamodb.send(
      new PutCommand({
        TableName: tableName,
        Item: item,
      })
    );
  } catch (error) {
    console.error('DynamoDB PutItem Error:', error);
    throw error;
  }
}

/**
 * Query items with partition key and pagination support
 */
export async function queryItems<T>(
  tableName: string,
  keyConditionExpression: string,
  expressionAttributeValues: Record<string, any>,
  limit?: number,
  exclusiveStartKey?: Record<string, any>
): Promise<{ items: T[]; lastEvaluatedKey?: Record<string, any> }> {
  try {
    const result = await dynamodb.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: keyConditionExpression,
        ExpressionAttributeValues: expressionAttributeValues,
        Limit: limit,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );

    return {
      items: (result.Items as T[]) || [],
      lastEvaluatedKey: result.LastEvaluatedKey,
    };
  } catch (error) {
    console.error('DynamoDB Query Error:', error);
    throw error;
  }
}

/**
 * Scan table with optional filter and pagination support
 */
export async function scanTable<T>(
  tableName: string,
  filterExpression?: string,
  expressionAttributeValues?: Record<string, any>,
  limit?: number,
  exclusiveStartKey?: Record<string, any>
): Promise<{ items: T[]; lastEvaluatedKey?: Record<string, any> }> {
  try {
    const result = await dynamodb.send(
      new ScanCommand({
        TableName: tableName,
        FilterExpression: filterExpression,
        ExpressionAttributeValues: expressionAttributeValues,
        Limit: limit,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );

    return {
      items: (result.Items as T[]) || [],
      lastEvaluatedKey: result.LastEvaluatedKey,
    };
  } catch (error) {
    console.error('DynamoDB Scan Error:', error);
    throw error;
  }
}

/**
 * Batch write items (up to 25 at a time)
 * 
 * Note: PutRequest will overwrite existing items with the same primary key (scientific_name).
 * This prevents duplicates but will update existing records.
 * 
 * @param tableName - DynamoDB table name
 * @param items - Array of items to write
 * @param skipExisting - If true, check for existing items and skip them (default: false)
 */
export async function batchWriteItems(
  tableName: string,
  items: Record<string, any>[],
  skipExisting: boolean = false
): Promise<{ written: number; skipped: number }> {
  let written = 0;
  let skipped = 0;
  
  // If skipExisting is true, check which items already exist
  let itemsToWrite = items;
  if (skipExisting) {
    const existingKeys = new Set<string>();
    
    // Batch get existing items (DynamoDB BatchGetItem supports up to 100 items)
    const batches = [];
    for (let i = 0; i < items.length; i += 100) {
      batches.push(items.slice(i, i + 100));
    }
    
    for (const batch of batches) {
      try {
        const keys = batch.map(item => ({ scientific_name: item.scientific_name }));
        const result = await dynamodb.send(
          new BatchGetCommand({
            RequestItems: {
              [tableName]: {
                Keys: keys,
              },
            },
          })
        );
        
        if (result.Responses && result.Responses[tableName]) {
          for (const existingItem of result.Responses[tableName]) {
            existingKeys.add(existingItem.scientific_name);
          }
        }
      } catch (error) {
        console.error('Error checking existing items:', error);
        // If check fails, proceed with writing (safer to overwrite than skip)
      }
    }
    
    // Filter out existing items
    itemsToWrite = items.filter(item => !existingKeys.has(item.scientific_name));
    skipped = items.length - itemsToWrite.length;
  }
  
  // DynamoDB batch write has 25 item limit
  const batches = [];
  for (let i = 0; i < itemsToWrite.length; i += 25) {
    batches.push(itemsToWrite.slice(i, i + 25));
  }

  for (const batch of batches) {
    try {
      await dynamodb.send(
        new BatchWriteCommand({
          RequestItems: {
            [tableName]: batch.map((item) => ({
              PutRequest: {
                Item: item,
              },
            })),
          },
        })
      );
      written += batch.length;
    } catch (error) {
      console.error('DynamoDB BatchWrite Error:', error);
      throw error;
    }
  }
  
  return { written, skipped };
}

