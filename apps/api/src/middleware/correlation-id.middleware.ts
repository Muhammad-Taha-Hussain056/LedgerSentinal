import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';

import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';

import { correlationIdSchema } from '@project/contracts';

import type { RequestWithContext } from '../interfaces/request-context.interface';

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware<RequestWithContext, ServerResponse> {
  use(request: RequestWithContext, response: ServerResponse, next: () => void): void {
    let headerCount = 0;
    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      if (request.rawHeaders[index]?.toLowerCase() === 'x-correlation-id') headerCount++;
    }

    const supplied = request.headers['x-correlation-id'];
    const accepted = headerCount <= 1 && typeof supplied === 'string' && supplied.length <= 128
      ? correlationIdSchema.safeParse(supplied)
      : undefined;
    const correlationId = accepted?.success ? accepted.data : randomUUID();

    request.context = Object.freeze({ correlationId });
    response.setHeader('X-Correlation-Id', correlationId);
    next();
  }
}
