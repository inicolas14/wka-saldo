import { closeBudgetPeriod } from '@/features/budgets-and-periods/application/close-budget-period';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import type { SplitChoice } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { getPeriodSpending } from '@/features/outbound-transactions/application/get-period-spending';
import { listSpending } from '@/features/outbound-transactions/application/list-outbound';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { PeriodTag, SpendingScope } from '@/features/outbound-transactions/domain/tagging.rules';
import { outboundTransaction } from '@/features/outbound-transactions/infrastructure/outbound.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, at noon on the phone's clock. */
const NOW = new Date(2026, 2, 15, 12);

const date = (text: string) => TransactionDateSchema.parse(text);

/** A database with one Wallet and March and April 2026 periods, March with this split. */
async function setUp(split: SplitChoice['split'] = 'Weekly') {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const opened = openWallet(
    unitOfWork,
    {
      name: 'GCash',
      walletType: 'EWallet',
      openingBalance: MoneySchema.parse(100000),
      openingDate: date('2026-01-31'),
    },
    NOW,
  );
  const createMonth = (month: number, choice: SplitChoice['split']) => {
    const created = createBudgetPeriod(
      unitOfWork,
      { month, year: 2026, split: choice, splitLength: null, useSplitNextMonth: false },
      NOW,
    );
    if (!created.ok) throw new Error(created.error);
    return created.value;
  };
  if (!opened.ok) throw new Error('The set-up failed');
  const walletId = opened.value;
  const march = createMonth(3, split);
  const april = createMonth(4, 'Whole');

  /** The id of March's Sub-Period that starts on this day of the month. */
  const block = (startDay: number) =>
    repositories.subPeriods
      .list(march)
      .find((candidate) => Number(candidate.startDate.slice(8)) === startDay)!.id;
  const record = (name: string, amount: number, tag: PeriodTag, day = '2026-03-10') => {
    const result = recordOutbound(
      unitOfWork,
      {
        type: 'Variable',
        name,
        isEssential: true,
        walletId,
        tag,
        amount: MoneySchema.parse(amount),
        transactionDate: date(day),
      },
      NOW,
    );
    if (!result.ok) throw new Error('The transaction could not be saved');
    return result.value;
  };

  const spending = () => getPeriodSpending(repositories, march);
  /** The names listed for this scope, in the order shown. */
  const names = (scope: SpendingScope) =>
    listSpending(repositories, scope).flatMap((day) => day.transactions.map(({ name }) => name));

  return { database, unitOfWork, march, april, block, record, spending, names };
}

test('the month’s total adds the whole month and every Sub-Period, each also totalled alone', async () => {
  const { march, block, record, spending } = await setUp();
  record('Rent', 5000, { budgetPeriodId: march });
  record('Groceries', 1200, { subPeriodId: block(8) });
  record('Fare', 300, { subPeriodId: block(8) });
  record('Lunch', 150, { subPeriodId: block(15) });

  expect(spending()).toEqual({
    total: 6650,
    wholeMonth: 5000,
    subPeriods: new Map([
      [block(1), 0],
      [block(8), 1500],
      [block(15), 150],
      [block(22), 0],
      [block(29), 0],
    ]),
  });
});

test('a transaction dated outside its period counts where it is tagged', async () => {
  const { march, block, record, spending, names } = await setUp();
  record('Early', 100, { budgetPeriodId: march }, '2026-02-10');
  record('Late', 200, { subPeriodId: block(22) }, '2026-03-02');

  expect(spending()).toMatchObject({ total: 300, wholeMonth: 100 });
  expect(spending().subPeriods.get(block(1))).toBe(0);
  expect(spending().subPeriods.get(block(22))).toBe(200);
  expect(names({ totalOf: march })).toEqual(['Late', 'Early']);
  expect(names({ tag: { subPeriodId: block(1) } })).toEqual([]);
});

test('a period with no spending totals zero and lists nothing', async () => {
  const { march, april, record, spending, names } = await setUp('Whole');
  record('Next month', 100, { budgetPeriodId: april });

  expect(spending()).toEqual({ total: 0, wholeMonth: 0, subPeriods: new Map() });
  expect(names({ totalOf: march })).toEqual([]);
  expect(names({ tag: { budgetPeriodId: march } })).toEqual([]);
});

test('a voided record is left out of the totals and the lists', async () => {
  const { database, march, block, record, spending, names } = await setUp();
  record('Rent', 5000, { budgetPeriodId: march });
  record('Groceries', 1200, { subPeriodId: block(8) });

  database.update(outboundTransaction).set({ isVoided: true }).run();
  record('Fare', 300, { subPeriodId: block(8) });

  expect(spending()).toMatchObject({ total: 300, wholeMonth: 0 });
  expect(spending().subPeriods.get(block(8))).toBe(300);
  expect(names({ totalOf: march })).toEqual(['Fare']);
  expect(names({ tag: { budgetPeriodId: march } })).toEqual([]);
});

test('each list holds only its own transactions, the newest first', async () => {
  const { march, april, block, record, names } = await setUp();
  record('Rent', 5000, { budgetPeriodId: march }, '2026-03-01');
  record('Groceries', 1200, { subPeriodId: block(8) }, '2026-03-12');
  record('Fare', 300, { subPeriodId: block(8) }, '2026-03-09');
  record('Lunch', 150, { subPeriodId: block(15) }, '2026-03-15');
  record('April rent', 5000, { budgetPeriodId: april });

  expect(names({ totalOf: march })).toEqual(['Lunch', 'Groceries', 'Fare', 'Rent']);
  expect(names({ tag: { budgetPeriodId: march } })).toEqual(['Rent']);
  expect(names({ tag: { subPeriodId: block(8) } })).toEqual(['Groceries', 'Fare']);
});

test('a closed period still shows what it spent', async () => {
  const { unitOfWork, march, block, record, spending } = await setUp();
  record('Groceries', 1200, { subPeriodId: block(8) });

  expect(closeBudgetPeriod(unitOfWork, march, new Date(2026, 3, 2)).ok).toBe(true);

  expect(spending()).toMatchObject({ total: 1200, wholeMonth: 0 });
});
