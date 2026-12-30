import type { Database } from '@/shared/infrastructure/db/database';

import type { TransferRepository } from '../application/ports';
import { transfer } from './transfer.table';

export function createTransferRepository(database: Database): TransferRepository {
  return {
    insert: (values) =>
      database.insert(transfer).values(values).returning({ id: transfer.id }).get().id,
  };
}
