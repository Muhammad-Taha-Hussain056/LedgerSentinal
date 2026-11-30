import 'reflect-metadata';

import type { IncomingMessage, ServerResponse } from 'node:http';

import {
  BadRequestException, Logger, PayloadTooLargeException, UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import { CorrelationIdMiddleware } from './middleware/correlation-id.middleware';
import type { RequestWithContext } from './interfaces/request-context.interface';

export const MAX_BODY_BYTES = 256 * 1024;

/** Call before init/listen so correlation precedes the native body parsers. */
export function configureHttpApplication(app: NestExpressApplication): void {
  const correlation = app.get(CorrelationIdMiddleware);
  app.use((request: RequestWithContext, response: ServerResponse, next: () => void) => {
    correlation.use(request, response, next);
  });
  app.useBodyParser('json', { limit: MAX_BODY_BYTES, inflate: false });
  app.useBodyParser('urlencoded', {
    limit: MAX_BODY_BYTES, inflate: false, extended: false, parameterLimit: 100,
  });
  // Parser errors can contain body excerpts. Only safe boundary messages escape.
  app.use((error: unknown, _request: IncomingMessage, _response: ServerResponse,
    next: (error: unknown) => void) => {
    const status = typeof error === 'object' && error !== null && 'status' in error
      ? error.status : undefined;
    if (status === 413) return next(new PayloadTooLargeException('Request body too large'));
    if (status === 415) return next(new UnsupportedMediaTypeException('Unsupported body encoding'));
    if (status === 400) return next(new BadRequestException('Invalid request body'));
    next(error);
  });
  app.setGlobalPrefix('v1');
}

export async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  try {
    const configured: unknown = app.get(ConfigService).get('PORT');
    const port = configured === undefined ? 3001 : Number(configured);
    if ((configured !== undefined && (typeof configured !== 'string' || !/^[1-9]\d*$/.test(configured))) ||
      !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('Invalid HTTP port configuration');
    }
    configureHttpApplication(app);
    app.enableShutdownHooks();
    await app.listen(port, '127.0.0.1');
  } catch (error) {
    await app.close();
    throw error;
  }
}

if (require.main === module) {
  void bootstrap().catch(() => {
    new Logger('Bootstrap').error('API startup failed');
    process.exitCode = 1;
  });
}
