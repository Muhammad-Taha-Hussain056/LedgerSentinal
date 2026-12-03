import type { AccountView, PaginationMeta } from '@project/contracts';

/** Exact aggregate projection; individual amount limits do not cap a sum. */
export type LedgerAccount = AccountView;
export interface LedgerPage<T> { readonly data: T[]; readonly meta: PaginationMeta }
