import type { UnitOfWork } from '@/shared/application/unit-of-work';
import type { Result } from '@/shared/lib/result';

import type { Database } from './database';

/** Thrown inside a transaction to roll it back while keeping the failed result. */
class Rollback {
  constructor(readonly result: Result<never, unknown>) {}
}

/**
 * A unit of work over this database. `createRepositories` is called with each transaction and
 * returns the repositories passed to the work, which may belong to more than one module.
 */
export function createDatabaseUnitOfWork<Repositories>(
  database: Database,
  createRepositories: (database: Database) => Repositories,
): UnitOfWork<Repositories> {
  return {
    run: <T, E>(work: (repositories: Repositories) => Result<T, E>): Result<T, E> => {
      try {
        return database.transaction((tx) => {
          const result = work(createRepositories(tx));
          if (!result.ok) throw new Rollback(result);
          return result;
        });
      } catch (error) {
        if (error instanceof Rollback) return error.result as Result<never, E>;
        throw error;
      }
    },
  };
}
