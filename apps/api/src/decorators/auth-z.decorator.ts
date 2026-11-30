import { SetMetadata } from '@nestjs/common';

import { AUTH_Z_CAPABILITIES } from '../interfaces/actor-context.interface';
import type { OperatorCapability } from '../interfaces/actor-context.interface';

export const AuthZ = (...capabilities: OperatorCapability[]) =>
  SetMetadata(AUTH_Z_CAPABILITIES, Object.freeze([...capabilities]));
