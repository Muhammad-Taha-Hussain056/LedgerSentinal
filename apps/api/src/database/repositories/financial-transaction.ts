import { LedgerOperationError } from '../../ledger/domain/ledger-operation.error';

interface PostgreSqlFailure { code?: string; constraint?: string | undefined }
function databaseFailure(error: unknown, depth = 0): PostgreSqlFailure {
  if (depth > 8 || typeof error !== 'object' || error === null) return {};
  if ('code' in error && typeof error.code === 'string') {
    return { code: error.code, constraint: 'constraint' in error && typeof error.constraint === 'string' ? error.constraint : undefined };
  }
  return 'cause' in error ? databaseFailure(error.cause, depth + 1) : {};
}
/** Three TOTAL transactions, including named identity recovery. Callback AND COMMIT
 * are inside attempt(); connectivity failures are not replayed automatically. */
export async function runFinancialTransaction<T>(attempt: (identityRecovery: boolean) => Promise<T>,
  identityConstraints: readonly string[] = []): Promise<T> {
  let identityRecovery = false;
  for (let index = 0; index < 3; index += 1) {
    try { return await attempt(identityRecovery); }
    catch (error) {
      if (error instanceof LedgerOperationError) throw error;
      const failure = databaseFailure(error);
      const identityRace = failure.code === '23505' && failure.constraint !== undefined && identityConstraints.includes(failure.constraint);
      if (failure.code === '40001' || failure.code === '40P01' || identityRace) {
        identityRecovery ||= identityRace;
        if (index < 2) continue;
        throw new LedgerOperationError('CONCURRENCY_RETRY_EXHAUSTED');
      }
      if (failure.code?.startsWith('08') || ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', '57P01', '57P02', '57P03'].includes(failure.code ?? '')) {
        throw new LedgerOperationError('DEPENDENCY_UNAVAILABLE');
      }
      throw new LedgerOperationError('LEDGER_INVARIANT_VIOLATION');
    }
  }
  throw new LedgerOperationError('CONCURRENCY_RETRY_EXHAUSTED');
}
