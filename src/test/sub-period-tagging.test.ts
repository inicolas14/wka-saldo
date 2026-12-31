import { changeSplit } from '@/features/budgets-and-periods/application/change-split';
import { closeBudgetPeriod } from '@/features/budgets-and-periods/application/close-budget-period';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { setUseSplitNextMonth } from '@/features/budgets-and-periods/application/set-use-split-next-month';
import type { SplitChoice } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { getOutbound } from '@/features/outbound-transactions/application/get-outbound';
import { listOpenPeriods } from '@/features/outbound-transactions/application/list-open-periods';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import { suggestedTag, type PeriodTag } from '@/features/outbound-transactions/domain/tagging.rules';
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

const WHOLE: SplitChoice = { split: 'Whole', splitLength: null };
const WEEKLY: SplitChoice = { split: 'Weekly', splitLength: null };
const DAILY: SplitChoice = { split: 'Daily', splitLength: null };
const EVERY_TEN_DAYS: SplitChoice = { split: 'EveryFewDays', splitLength: 10 };

const date = (text: string) => TransactionDateSchema.parse(text);

/** A database with one Wallet and a March 2026 period with this split. */
async function setUp(choice: SplitChoice = WEEKLY) {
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
  const created = createBudgetPeriod(
    unitOfWork,
    { month: 3, year: 2026, ...choice, useSplitNextMonth: false },
    NOW,
  );
  if (!opened.ok || !created.ok) throw new Error('The set-up failed');
  const walletId = opened.value;
  const march = created.value;

  /** March's Sub-Periods, the earliest first. */
  const blocks = () => repositories.subPeriods.list(march);
  /** The id of March's Sub-Period that starts on this day of the month. */
  const block = (startDay: number) =>
    blocks().find((candidate) => Number(candidate.startDate.slice(8)) === startDay)!.id;
  const record = (tag: PeriodTag, day = '2026-03-10', now = NOW) =>
    recordOutbound(
      unitOfWork,
      {
        type: 'Variable',
        name: 'Groceries',
        isEssential: true,
        walletId,
        tag,
        amount: MoneySchema.parse(100),
        transactionDate: date(day),
      },
      now,
    );
  const suggest = (day: string) => suggestedTag(listOpenPeriods(repositories), date(day));

  const change = (to: SplitChoice) => changeSplit(unitOfWork, march, to);
  const period = () => getBudgetPeriod(repositories, march, NOW)!;

  return { database, unitOfWork, repositories, march, block, record, suggest, change, period };
}

test.each([
  ['weeks', WEEKLY, '2026-03-15', 15],
  ['weeks, on the short last one', WEEKLY, '2026-03-31', 29],
  ['days', DAILY, '2026-03-15', 15],
  ['blocks of 10 days', EVERY_TEN_DAYS, '2026-03-20', 11],
])('in a month split into %s the Sub-Period of the date is suggested', async (_, choice, day, start) => {
  const { block, suggest } = await setUp(choice);

  expect(suggest(day)).toEqual({ subPeriodId: block(start) });
});

test('in a whole month the Budget Period is suggested', async () => {
  const { march, suggest } = await setUp(WHOLE);

  expect(suggest('2026-03-15')).toEqual({ budgetPeriodId: march });
});

test('a date in no open period suggests nothing', async () => {
  const { suggest } = await setUp();

  expect(suggest('2026-02-28')).toBeNull();
});

test('a transaction tagged to a Sub-Period is saved with it alone and read back with it', async () => {
  const { database, repositories, block, record } = await setUp();

  const result = record({ subPeriodId: block(8) });
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(database.select().from(outboundTransaction).all()).toMatchObject([
    { budgetPeriodId: null, subPeriodId: block(8) },
  ]);
  expect(getOutbound(repositories, result.value)).toMatchObject({
    budgetPeriod: { month: 3, year: 2026 },
    subPeriod: { startDate: '2026-03-08', endDate: '2026-03-14' },
  });
});

test('a transaction tagged to the whole month of a split month has no Sub-Period', async () => {
  const { database, repositories, march, record } = await setUp();

  const result = record({ budgetPeriodId: march });
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(database.select().from(outboundTransaction).all()).toMatchObject([
    { budgetPeriodId: march, subPeriodId: null },
  ]);
  expect(getOutbound(repositories, result.value)).toMatchObject({
    budgetPeriod: { month: 3, year: 2026 },
    subPeriod: null,
  });
});

test('a Sub-Period of a closed Budget Period is refused', async () => {
  const { database, unitOfWork, march, block, record } = await setUp();
  const lateEntryDay = new Date(2026, 3, 2);
  expect(closeBudgetPeriod(unitOfWork, march, lateEntryDay).ok).toBe(true);

  expect(record({ subPeriodId: block(8) }, '2026-03-10', lateEntryDay)).toEqual({
    ok: false,
    error: 'PeriodClosed',
  });

  expect(database.select().from(outboundTransaction).all()).toEqual([]);
});

/** A period's split is locked, so changing it is refused and leaves it and its blocks as they were. */
function expectLocked({ change, period }: Awaited<ReturnType<typeof setUp>>) {
  const before = period();

  expect(before.isSplitLocked).toBe(true);
  expect(change(DAILY)).toEqual({ ok: false, error: 'SplitLocked' });
  expect(change(WHOLE)).toEqual({ ok: false, error: 'SplitLocked' });
  expect(period()).toEqual(before);
}

test('a transaction tagged to a Sub-Period locks the split of its Budget Period', async () => {
  const context = await setUp();
  expect(context.period().isSplitLocked).toBe(false);

  context.record({ subPeriodId: context.block(8) });

  expectLocked(context);
});

test('a voided record still locks the split', async () => {
  const context = await setUp();
  context.record({ subPeriodId: context.block(8) });

  context.database.update(outboundTransaction).set({ isVoided: true }).run();

  expectLocked(context);
});

test('transactions tagged to the whole month leave the split changeable', async () => {
  const { march, record, change, period } = await setUp();
  record({ budgetPeriodId: march });

  expect(period().isSplitLocked).toBe(false);
  expect(change(DAILY)).toEqual({ ok: true, value: undefined });
  expect(period().subPeriods).toHaveLength(31);
});

test('a lock in one month leaves another month’s split changeable', async () => {
  const { unitOfWork, block, record } = await setUp();
  const april = createBudgetPeriod(
    unitOfWork,
    { month: 4, year: 2026, ...WEEKLY, useSplitNextMonth: false },
    NOW,
  );
  if (!april.ok) throw new Error(april.error);
  record({ subPeriodId: block(8) });

  expect(changeSplit(unitOfWork, april.value, DAILY)).toEqual({ ok: true, value: undefined });
});

test('"Use this split next month" can still be changed on a locked split', async () => {
  const { unitOfWork, march, block, record, period } = await setUp();
  record({ subPeriodId: block(8) });

  expect(setUseSplitNextMonth(unitOfWork, march, true)).toEqual({ ok: true, value: undefined });

  expect(period().useSplitNextMonth).toBe(true);
});
