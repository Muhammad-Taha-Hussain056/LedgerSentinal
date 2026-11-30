import { SetMetadata } from '@nestjs/common';

import { IS_PUBLIC } from './public.decorator';

/** Explicitly protects a handler, including one within a public controller. */
export const AuthN = () => SetMetadata(IS_PUBLIC, false);
