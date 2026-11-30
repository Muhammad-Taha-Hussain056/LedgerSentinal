import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger';

const problem: SchemaObject = {
  type: 'object', required: ['type', 'title', 'status', 'code', 'correlationId'],
  properties: { type: { type: 'string' }, title: { type: 'string' }, status: { type: 'integer' },
    code: { type: 'string' }, correlationId: { type: 'string' }, detail: { type: 'string' },
    instance: { type: 'string' }, errors: { type: 'array', items: { type: 'object',
      required: ['path', 'code', 'message'], properties: { path: { type: 'string' },
        code: { type: 'string' }, message: { type: 'string' } } } } },
};

/** Documentation only: authentication policy always remains explicit and separate. */
export function ApiRoute(options: { summary: string; status?: number; data: SchemaObject; errors?: readonly number[] }) {
  return applyDecorators(ApiOperation({ summary: options.summary }),
    ApiResponse({ status: options.status ?? 200, schema: { type: 'object', required: ['data', 'meta'],
      properties: { data: options.data, meta: { type: 'object', required: ['correlationId'],
        properties: { correlationId: { type: 'string' } } } } } }),
    ...(options.errors ?? [400, 401, 403, 500, 503]).map((status) => ApiResponse({ status,
      description: 'Safe RFC-9457 problem', content: { 'application/problem+json': { schema: problem } } })));
}
