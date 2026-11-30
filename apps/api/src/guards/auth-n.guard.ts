import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import { IS_PUBLIC } from '../decorators/public.decorator';
import { isOperatorCapability, OPERATOR_CAPABILITIES } from '../interfaces/actor-context.interface';
import type { ActorContext, RequestWithActor } from '../interfaces/actor-context.interface';
import { operatorJwtConfiguration } from './operator-jwt.configuration';
import type { OperatorJwtConfiguration } from './operator-jwt.configuration';

function actorFromPayload(payload: Record<string, unknown>): ActorContext {
  const { iat, exp, capabilities } = payload;
  const now = Math.floor(Date.now() / 1000);
  if (typeof iat !== 'number' || !Number.isSafeInteger(iat) || iat <= 0 || iat > now ||
    typeof exp !== 'number' || !Number.isSafeInteger(exp) || exp <= now || exp <= iat ||
    exp - iat > 900 || !Array.isArray(capabilities) || capabilities.length > OPERATOR_CAPABILITIES.length) {
    throw new UnauthorizedException();
  }
  const supplied: readonly unknown[] = capabilities;
  const granted = supplied.filter(isOperatorCapability);
  if (granted.length !== supplied.length || new Set(granted).size !== granted.length) {
    throw new UnauthorizedException();
  }
  return Object.freeze({ actorId: 'demo-operator', actorKind: 'operator',
    capabilities: Object.freeze([...granted]) });
}

@Injectable()
export class AuthNGuard implements CanActivate {
  private readonly policy: OperatorJwtConfiguration;

  constructor(config: ConfigService, private readonly jwt: JwtService, private readonly reflector: Reflector) {
    this.policy = operatorJwtConfiguration(config);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') throw new UnauthorizedException();
    const request = context.switchToHttp().getRequest<RequestWithActor>();
    delete request.actor;
    if (this.reflector.getAllAndOverride<unknown>(IS_PUBLIC, [context.getHandler(), context.getClass()]) === true) {
      return true;
    }
    let count = 0;
    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      if (request.rawHeaders[index]?.toLowerCase() === 'authorization') count++;
    }
    const header = request.headers.authorization;
    if (count !== 1 || typeof header !== 'string' || header.length > 8192) throw new UnauthorizedException();
    const token = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header)?.[1];
    if (!token) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token, {
        secret: this.policy.secret, algorithms: ['HS256'], issuer: this.policy.issuer,
        audience: this.policy.audience, subject: 'demo-operator', maxAge: '15m',
        ignoreExpiration: false, ignoreNotBefore: false, clockTolerance: 0,
      });
      request.actor = actorFromPayload(payload);
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
