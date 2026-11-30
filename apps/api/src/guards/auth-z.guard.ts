import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { IS_PUBLIC } from '../decorators/public.decorator';
import { AUTH_Z_CAPABILITIES, isOperatorCapability } from '../interfaces/actor-context.interface';
import type { RequestWithActor } from '../interfaces/actor-context.interface';

/** Runs after AuthN. It never interprets a token, body, or identity header. */
@Injectable()
export class AuthZGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') throw new UnauthorizedException();
    if (this.reflector.getAllAndOverride<unknown>(IS_PUBLIC, [context.getHandler(), context.getClass()]) === true) {
      return true;
    }
    const actor = context.switchToHttp().getRequest<RequestWithActor>().actor;
    if (!actor || actor.actorId !== 'demo-operator' || actor.actorKind !== 'operator') {
      throw new UnauthorizedException();
    }

    const capabilities: unknown = actor.capabilities;
    if (!Array.isArray(capabilities)) throw new ForbiddenException();
    const granted: readonly unknown[] = capabilities;
    if (!granted.every(isOperatorCapability)) throw new ForbiddenException();

    const required = this.reflector.getAllAndOverride<unknown>(AUTH_Z_CAPABILITIES, [
      context.getHandler(), context.getClass(),
    ]);
    // No additional policy still requires the authenticated fixed actor above.
    if (required === undefined) return true;
    if (!Array.isArray(required)) throw new ForbiddenException();
    const requirements: readonly unknown[] = required;
    for (const capability of requirements) {
      if (!isOperatorCapability(capability) || !granted.includes(capability)) {
        throw new ForbiddenException();
      }
    }
    return true;
  }
}
