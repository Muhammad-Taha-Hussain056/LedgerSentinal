import type { ServerResponse } from 'node:http';

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';

import { listMetaSchema, paginationMetaSchema, problemSchema, successMetaSchema } from '@project/contracts';
import type { PaginationMeta } from '@project/contracts';

import type { RequestWithContext } from '../interfaces/request-context.interface';

/** Explicit paginated projection for controllers; contains no transport request ID. */
export class PaginatedResult<T> {
  constructor(readonly data: readonly T[], readonly pagination: PaginationMeta) {}
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function listEnvelope(data: readonly unknown[], meta: unknown, correlationId: string) {
  const pagination = paginationMetaSchema.safeParse(meta);
  if (!pagination.success || data.length > pagination.data.limit || data.length > pagination.data.total) {
    throw new InternalServerErrorException('Invalid pagination metadata');
  }
  return { data, meta: { ...pagination.data, correlationId } };
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor<unknown, unknown> {
  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const response = context.switchToHttp().getResponse<ServerResponse>();
    const metadata = successMetaSchema.safeParse(request.context);
    if (!metadata.success) throw new InternalServerErrorException('Request context unavailable');
    const { correlationId } = metadata.data;

    return next.handle().pipe(map((value: unknown) => {
      if (response.statusCode === 204 || response.statusCode === 304) return undefined;
      const problem = problemSchema.safeParse(value);
      if (problem.success) {
        response.statusCode = problem.data.status;
        response.setHeader('Content-Type', 'application/problem+json');
        return { ...problem.data, correlationId };
      }
      if (response.statusCode >= 400 ||
        String(response.getHeader('Content-Type')).startsWith('application/problem+json')) return value;
      if (value instanceof PaginatedResult) return listEnvelope(value.data, value.pagination, correlationId);

      // Only recognize complete transport envelopes, not arbitrary domain data/meta fields.
      if (isRecord(value) && Object.keys(value).length === 2 && 'data' in value &&
        isRecord(value.meta) && 'correlationId' in value.meta) {
        const meta = { ...value.meta, correlationId };
        const list = listMetaSchema.safeParse(meta);
        if (list.success && Array.isArray(value.data)) {
          const { page, limit, total, pages } = list.data;
          const pagination = { page, limit, total, pages };
          return listEnvelope(value.data, pagination, correlationId);
        }
        if (successMetaSchema.safeParse(meta).success) return { data: value.data ?? null, meta: metadata.data };
        throw new InternalServerErrorException('Invalid response metadata');
      }
      return { data: value ?? null, meta: metadata.data };
    }));
  }
}
