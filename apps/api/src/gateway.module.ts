import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';

import { AuthNGuard } from './guards/auth-n.guard';
import { AuthZGuard } from './guards/auth-z.guard';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { CorrelationIdMiddleware } from './middleware/correlation-id.middleware';
import { ExceptionsFilter } from './filters/exceptions.filter';
import { ValidationPipe } from './pipes/validation.pipe';

@Module({
  imports: [ConfigModule, JwtModule.register({})],
  providers: [
    CorrelationIdMiddleware,
    { provide: APP_FILTER, useClass: ExceptionsFilter },
    { provide: APP_PIPE, useClass: ValidationPipe },
    { provide: APP_GUARD, useClass: AuthNGuard },
    { provide: APP_GUARD, useClass: AuthZGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
  exports: [CorrelationIdMiddleware],
})
export class GatewayModule {}
