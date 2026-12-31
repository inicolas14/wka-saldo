import type { Result } from '@/shared/lib/result';

/**
 * Runs synchronous work in one database transaction, passing it the repositories.
 * Everything it wrote is rolled back when it returns a failed result or throws.
 */
export interface UnitOfWork<Repositories> {
  run<T, E>(work: (repositories: Repositories) => Result<T, E>): Result<T, E>;
}
