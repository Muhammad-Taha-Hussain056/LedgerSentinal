import { ConfigService } from '@nestjs/config';

export interface OperatorJwtConfiguration {
  readonly secret: Buffer;
  readonly issuer: string;
  readonly audience: string;
}

export class OperatorAuthenticationConfigurationError extends Error {
  constructor() {
    super('Invalid operator authentication configuration');
    this.name = 'OperatorAuthenticationConfigurationError';
  }
}

function label(value: unknown): string {
  if (typeof value !== 'string' || !/^[\x21-\x7e]{1,128}$/.test(value)) {
    throw new OperatorAuthenticationConfigurationError();
  }
  return value;
}

/** No default secret or dotenv loading; startup fails closed outside explicit demo mode. */
export function operatorJwtConfiguration(config: ConfigService): OperatorJwtConfiguration {
  const value: unknown = config.get('OPERATOR_JWT_SECRET');
  if (config.get<unknown>('LOCAL_DEMO_MODE') !== 'true' || typeof value !== 'string' ||
    !/^[A-Za-z0-9_-]{43,86}$/.test(value)) throw new OperatorAuthenticationConfigurationError();
  const secret = Buffer.from(value, 'base64url');
  if (secret.length < 32 || secret.length > 64 || secret.toString('base64url') !== value) {
    throw new OperatorAuthenticationConfigurationError();
  }
  return {
    secret, issuer: label(config.get<unknown>('OPERATOR_JWT_ISSUER')),
    audience: label(config.get<unknown>('OPERATOR_JWT_AUDIENCE')),
  };
}
