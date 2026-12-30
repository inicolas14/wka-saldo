import { useDatabase } from '@/providers/database-provider';
import { notifySaved } from '@/shared/ui/saved-data';

import { reviewTransfer } from '../application/review-transfer';
import { transferMoney } from '../application/transfer-money';
import type { CreateTransfer } from '../domain/transfer.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/**
 * `review` returns what a Transfer would do without saving it. `save` saves it and reloads the
 * screens showing Wallets.
 */
export function useTransfer() {
  const database = useDatabase();

  return {
    review: (input: CreateTransfer) => reviewTransfer(createRepositories(database), input),
    save: (input: CreateTransfer) => {
      const result = transferMoney(createUnitOfWork(database), input);
      if (result.ok) notifySaved();
      return result;
    },
  };
}
