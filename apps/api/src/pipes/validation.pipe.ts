import { BadRequestException, Injectable, ValidationPipe as NestValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

import type { FieldError } from '@project/contracts';

/** Only this trusted exception may carry validation details through the filter. */
export class InputValidationException extends BadRequestException {
  constructor(readonly fieldErrors: readonly FieldError[]) { super(); }
}

function safeErrors(errors: ValidationError[], prefix = '', depth = 0): FieldError[] {
  if (depth > 8) return [{ path: prefix, code: 'INVALID_INPUT', message: 'Invalid value.' }];
  return errors.slice(0, 50).flatMap((error) => {
    // Unknown keys are caller-controlled and must not be echoed as field paths.
    const unknown = error.constraints?.whitelistValidation !== undefined;
    const key = /^[A-Za-z0-9_]{1,64}$/.test(error.property) ? error.property : '';
    const path = unknown ? prefix : [prefix, key].filter(Boolean).join('.');
    const own = error.constraints ? [{ path, code: unknown ? 'UNKNOWN_FIELD' : 'INVALID_INPUT',
      message: unknown ? 'Unexpected field.' : 'Invalid value.' }] : [];
    return [...own, ...safeErrors(error.children ?? [], path, depth + 1)];
  }).slice(0, 50);
}

/** Nested DTOs opt into recursive validation with ValidateNested. Invoice imports
 * must validate a bounded records: unknown[] envelope without ValidateNested;
 * their owning use case validates every row independently for partial success.
 */
@Injectable()
export class ValidationPipe extends NestValidationPipe {
  constructor() {
    super({ whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true,
      transform: true, transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
      exceptionFactory: (errors) => new InputValidationException(safeErrors(errors)) });
  }
}
