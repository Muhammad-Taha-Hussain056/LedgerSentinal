import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = Symbol('IS_PUBLIC');

/** Exempts only operator auth; webhook signature verification remains independent. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
