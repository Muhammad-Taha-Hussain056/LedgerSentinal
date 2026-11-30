import type { ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

import { HttpException, Injectable, Logger } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { finalize, tap } from 'rxjs';
import type { Observable } from 'rxjs';

import { correlationIdSchema } from '@project/contracts';

import type { RequestWithContext } from '../interfaces/request-context.interface';

@Injectable()
export class LoggingInterceptor implements NestInterceptor<unknown, unknown> {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const started = performance.now();
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const response = context.switchToHttp().getResponse<ServerResponse>();
    const correlation = correlationIdSchema.safeParse(request.context?.correlationId);
    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(request.method ?? '')
      ? request.method : 'OTHER';
    // Static handler identity avoids logging user-controlled path parameters or queries.
    const route = `${context.getClass().name}.${context.getHandler().name}`;
    let errorStatus: number | undefined;

    return next.handle().pipe(
      tap({ error: (error: unknown) => {
        errorStatus = error instanceof HttpException ? error.getStatus() : 500;
      } }),
      finalize(() => {
        const status = errorStatus ?? response.statusCode;
        this.logger.log({
          correlationId: correlation.success ? correlation.data : 'unavailable',
          method, route, status, outcome: status >= 400 ? 'error' : 'success',
          durationMs: Math.max(0, Math.round(performance.now() - started)),
        });
      }),
    );
  }
}
