import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';

import { Catch, HttpException } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';

import { correlationIdSchema } from '@project/contracts';

import type { RequestWithContext } from '../interfaces/request-context.interface';
import { InputValidationException } from '../pipes/validation.pipe';

const CATEGORIES: Readonly<Record<number, readonly [string, string, string]>> = {
  400: ['INVALID_INPUT', 'Invalid input', 'Check the request fields and try again.'],
  401: ['UNAUTHENTICATED', 'Authentication required', 'Provision a valid local operator credential.'],
  403: ['FORBIDDEN', 'Access denied', 'This operation requires an allowed capability.'],
  404: ['NOT_FOUND', 'Not found', 'The requested resource is unavailable.'],
  405: ['METHOD_NOT_ALLOWED', 'Method not allowed', 'Use an allowed request method.'],
  409: ['CONFLICT', 'Conflict', 'Refresh the current state before trying again.'],
  413: ['PAYLOAD_TOO_LARGE', 'Payload too large', 'Reduce the request size.'],
  415: ['UNSUPPORTED_MEDIA_TYPE', 'Unsupported media type', 'Use a supported request format.'],
  429: ['RATE_LIMITED', 'Too many requests', 'Wait before trying again.'],
  500: ['INTERNAL_ERROR', 'Internal error', 'The request could not be completed.'],
  503: ['DEPENDENCY_UNAVAILABLE', 'Service unavailable', 'A required service is unavailable. Try again shortly.'],
};

@Catch()
export class ExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<RequestWithContext>();
    const response = context.getResponse<ServerResponse>();
    if (response.headersSent) return;
    const candidate = exception instanceof HttpException ? exception.getStatus() : 500;
    const status = Number.isInteger(candidate) && candidate >= 400 && candidate <= 599 ? candidate : 500;
    const [code, title, detail] = CATEGORIES[status] ?? ['HTTP_ERROR', 'Request failed', 'The request could not be completed.'];
    const parsed = correlationIdSchema.safeParse(request.context?.correlationId);
    const correlationId = parsed.success ? parsed.data : randomUUID();
    const path = (request.url ?? '/').split(/[?#]/, 1)[0] ?? '/';
    const instance = /^\/(?!\/)[^?#\r\n]*$/.test(path) ? path : '/';
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/problem+json');
    response.setHeader('X-Correlation-Id', correlationId);
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify({ type: 'about:blank', title, status, detail, instance, code, correlationId,
      ...(exception instanceof InputValidationException ? { errors: exception.fieldErrors } : {}) }));
  }
}
