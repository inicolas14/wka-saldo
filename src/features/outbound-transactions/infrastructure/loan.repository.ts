import { eq } from 'drizzle-orm';

import type { Database } from '@/shared/infrastructure/db/database';
import { nameKeyOf } from '@/shared/infrastructure/db/name-key';

import type { LoanRepository } from '../application/ports';
import { loan } from './loan.table';

const loanColumns = {
  id: loan.id,
  name: loan.name,
  lender: loan.lender,
  principal: loan.principal,
  interestRate: loan.interestRate,
  rateUnit: loan.rateUnit,
  term: loan.term,
  interestType: loan.interestType,
  replacedPayment: loan.replacedPayment,
  startDate: loan.startDate,
  dueDay: loan.dueDay,
  paymentsMade: loan.paymentsMade,
  owedWhenAdded: loan.owedWhenAdded,
};

export function createLoanRepository(database: Database): LoanRepository {
  return {
    insert: (added) =>
      database
        .insert(loan)
        .values({ ...added, nameKey: nameKeyOf(added.name) })
        .returning({ id: loan.id })
        .get().id,
    update: ({ id, ...saved }) =>
      database
        .update(loan)
        .set({ ...saved, nameKey: nameKeyOf(saved.name) })
        .where(eq(loan.id, id))
        .run(),
    delete: (id) => database.delete(loan).where(eq(loan.id, id)).run(),
    listNamed: (name) =>
      database
        .select(loanColumns)
        .from(loan)
        .where(eq(loan.nameKey, nameKeyOf(name)))
        .all(),
    list: () => database.select(loanColumns).from(loan).all(),
    get: (id) => database.select(loanColumns).from(loan).where(eq(loan.id, id)).get() ?? null,
  };
}
