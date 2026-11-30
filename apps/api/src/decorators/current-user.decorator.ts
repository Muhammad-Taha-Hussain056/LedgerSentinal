import { createParamDecorator, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';

import type { ActorContext, RequestWithActor } from '../interfaces/actor-context.interface';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorContext => {
    const actor = context.switchToHttp().getRequest<RequestWithActor>().actor;
    if (!actor) throw new UnauthorizedException();
    return actor;
  },
);
