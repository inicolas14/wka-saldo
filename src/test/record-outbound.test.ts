import { sql } from 'drizzle-orm';

import { closeBudgetPeriod } from '@/features/budgets-and-periods/application/close-budget-period';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { getOutbound } from '@/features/outbound-transactions/application/get-outbound';
import { listOpenPeriods } from '@/features/outbound-transactions/application/list-open-periods';
import { listOutbound } from '@/features/outbound-transactions/application/list-outbound';
import { previewOutbound } from '@/features/outbound-transactions/application/preview-outbound';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type {
  AssetType,
  CreateFinancialOut,
  CreateOutbound,
  CreateVariableExpense,
  OutboundType,
} from '@/features/outbound-transactions/domain/outbound.schema';
import { suggestedTag } from '@/features/outbound-transactions/domain/tagging.rules';
import {
  discretionaryExpense,
  financialOut,
  outboundTransaction,
  variableExpense,
} from '@/features/outbound-transactions/infrastructure/outbound.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { transferMoney } from '@/features/wallets-and-ledger/application/transfer-money';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import {
  ledgerEntry,
  ledgerPosting,
} from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { OutboundIdSchema, type BudgetPeriodId, type WalletId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const open = (
    name: string,
    units: number,
    walletType: CreateWallet['walletType'] = 'EWallet',
  ): WalletId => {
    const result = openWallet(
      unitOfWork,
      { name, walletType, openingBalance: money(units), openingDate: date('2026-01-31') },
      NOW,
    );
    if (!result.ok) throw new Error('The Wallet could not be opened');
    return result.value;
  };

  const addPeriod = (month: CalendarMonth, now: Date = NOW): BudgetPeriodId => {
    const result = createBudgetPeriod(
      unitOfWork,
      { ...month, split: 'Whole', splitLength: null, useSplitNextMonth: false },
      now,
    );
    if (!result.ok) throw new Error('The Budget Period could not be created');
    return result.value;
  };

  const record = (
    walletId: WalletId | null,
    budgetPeriodId: BudgetPeriodId | null,
    units: number,
    input: Partial<CreateVariableExpense> = {},
    now: Date = NOW,
  ) =>
    recordOutbound(
      unitOfWork,
      {
        type: 'Variable',
        name: 'Groceries',
        isEssential: true,
        walletId,
        tag: budgetPeriodId === null ? null : { budgetPeriodId },
        amount: money(units),
        transactionDate: date('2026-03-15'),
        ...input,
      },
      now,
    );

  const balance = (walletId: WalletId) => getWallet(repositories, walletId)?.balance;

  return { database, unitOfWork, repositories, open, addPeriod, record, balance };
}

const march = { month: 3, year: 2026 };

/** The expense accounts that have been posted to, in the order of posting. */
function expenseAccounts(database: Awaited<ReturnType<typeof createTestDatabase>>) {
  return database
    .select()
    .from(ledgerEntry)
    .all()
    .filter((entry) => entry.accountKind === 'Expense')
    .map((entry) => entry.accountName);
}

test('a Variable Expense lowers the Wallet balance and is listed', async () => {
  const { repositories, open, addPeriod, record, balance } = await setUp();
  const gcash = open('GCash', 100000);
  const period = addPeriod(march);

  const result = record(gcash, period, 30000);

  expect(result).toEqual({ ok: true, value: expect.any(Number) });
  expect(balance(gcash)).toBe(70000);
  expect(listOutbound(repositories)).toEqual([
    {
      date: '2026-03-15',
      transactions: [
        {
          id: result.ok ? result.value : null,
          type: 'Variable',
          name: 'Groceries',
          walletName: 'GCash',
          amount: 30000,
          date: '2026-03-15',
        },
      ],
    },
  ]);
});

test('a Variable Expense is read back with everything recorded about it', async () => {
  const { repositories, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 100000);
  const period = addPeriod(march);

  const result = record(gcash, period, 30000, {
    merchant: 'SM',
    isEssential: false,
    transactionDate: date('2026-03-01'),
  });
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(getOutbound(repositories, result.value)).toEqual({
    id: result.value,
    type: 'Variable',
    name: 'Groceries',
    walletName: 'GCash',
    amount: 30000,
    date: '2026-03-01',
    budgetPeriod: { month: 3, year: 2026 },
    subPeriod: null,
    merchant: 'SM',
    isEssential: false,
    occasion: null,
    assetType: null,
  });
});

test('a transaction saved without a merchant is read back without one', async () => {
  const { repositories, open, addPeriod, record } = await setUp();
  const result = record(open('GCash', 100000), addPeriod(march), 30000, { merchant: '   ' });
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(getOutbound(repositories, result.value)).toMatchObject({
    merchant: null,
    isEssential: true,
  });
});

test('a transaction that does not exist is not shown', async () => {
  const { repositories } = await setUp();

  expect(getOutbound(repositories, OutboundIdSchema.parse(99))).toBeNull();
});

test('a Wallet with a mix of entries names the record behind each one', async () => {
  const { unitOfWork, repositories, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 100000);
  const bank = open('BPI', 50000, 'BankAccount');
  const period = addPeriod(march);
  const spent = record(gcash, period, 30000, { transactionDate: date('2026-03-10') });
  const transferred = transferMoney(
    unitOfWork,
    {
      fromWalletId: gcash,
      toWalletId: bank,
      amount: money(1000),
      fee: money(0),
      transactionDate: date('2026-03-12'),
    },
    NOW,
  );
  if (!spent.ok || !transferred.ok) throw new Error('The money could not be moved');

  expect(
    getWallet(repositories, gcash)?.entries.map(({ sourceType, sourceId }) => [
      sourceType,
      sourceId,
    ]),
  ).toEqual([
    ['Transfer', transferred.value],
    ['Outbound', spent.value],
    ['WalletOpening', gcash],
  ]);
});

test('a Variable Expense is saved with its details and a Posting that names it', async () => {
  const { database, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 100000);
  const period = addPeriod(march);

  const result = record(gcash, period, 30000, {
    name: '  Groceries  ',
    merchant: '  SM  ',
    isEssential: false,
    transactionDate: date('2026-03-01'),
  });

  const id = result.ok ? result.value : null;
  expect(database.select().from(outboundTransaction).all()).toEqual([
    {
      id,
      type: 'Variable',
      name: 'Groceries',
      amount: 30000,
      transactionDate: '2026-03-01',
      walletId: gcash,
      budgetPeriodId: period,
      subPeriodId: null,
      isVoided: false,
      voidedDate: null,
      voidReason: null,
      revisionOfId: null,
    },
  ]);
  expect(database.select().from(variableExpense).all()).toEqual([
    { outboundId: id, merchant: 'SM', isEssential: false },
  ]);
  expect(database.select().from(ledgerPosting).all().at(-1)).toMatchObject({
    sourceType: 'Outbound',
    sourceId: id,
    transactionDate: '2026-03-01',
    createdDate: NOW.toISOString(),
  });
});

test('a blank merchant is left out', async () => {
  const { database, open, addPeriod, record } = await setUp();

  record(open('GCash', 1000), addPeriod(march), 100, { merchant: '   ' });

  expect(database.select().from(variableExpense).all()).toMatchObject([{ merchant: null }]);
});

test('spending on a credit card raises what is owed', async () => {
  const { open, addPeriod, record, balance } = await setUp();
  const card = open('Visa', 50000, 'CreditCard');

  expect(record(card, addPeriod(march), 30000).ok).toBe(true);

  expect(balance(card)).toBe(80000);
});

test('spending may take a cash Wallet to exactly zero', async () => {
  const { open, addPeriod, record, balance } = await setUp();
  const cash = open('Cash', 1000, 'Cash');

  expect(record(cash, addPeriod(march), 1000).ok).toBe(true);

  expect(balance(cash)).toBe(0);
});

/** Nothing was recorded, and no Posting beyond the Opening Balance of the one Wallet. */
function expectNothingSaved({ database, repositories }: Awaited<ReturnType<typeof setUp>>) {
  expect(listOutbound(repositories)).toEqual([]);
  expect(database.select().from(outboundTransaction).all()).toEqual([]);
  expect(database.select().from(variableExpense).all()).toEqual([]);
  expect(database.select().from(discretionaryExpense).all()).toEqual([]);
  expect(database.select().from(financialOut).all()).toEqual([]);
  expect(database.select().from(ledgerPosting).all()).toHaveLength(1);
}

test.each([
  ['a zero amount', { amount: money(0) }, 'AmountNotPositive'],
  ['a negative amount', { amount: money(-1) }, 'AmountNotPositive'],
  ['an amount above 1 trillion', { amount: money(1e12 + 1) }, 'AmountTooLarge'],
  ['a missing name', { name: '   ' }, 'NameRequired'],
  ['a missing Wallet', { walletId: null }, 'WalletRequired'],
  ['a missing Budget Period', { tag: null }, 'PeriodRequired'],
  ['a date after today', { transactionDate: date('2026-03-16') }, 'FutureDate'],
])('%s is refused and nothing is saved', async (_, input, error) => {
  const context = await setUp();
  const gcash = context.open('GCash', 1000);

  expect(context.record(gcash, context.addPeriod(march), 100, input)).toEqual({
    ok: false,
    error,
  });

  expectNothingSaved(context);
});

test('a Wallet other than a credit card cannot go below zero', async () => {
  const context = await setUp();
  const gcash = context.open('GCash', 1000);

  expect(context.record(gcash, context.addPeriod(march), 1250)).toEqual({
    ok: false,
    error: { type: 'InsufficientFunds', walletId: gcash, walletName: 'GCash', shortfall: 250 },
  });

  expectNothingSaved(context);
});

test('an archived Wallet is refused', async () => {
  const context = await setUp();
  const gcash = context.open('GCash', 1000);
  const period = context.addPeriod(march);
  context.database.run(sql`UPDATE wallet SET is_active = 0 WHERE id = ${gcash}`);

  expect(context.record(gcash, period, 100)).toEqual({
    ok: false,
    error: { type: 'ArchivedWallet', walletId: gcash, walletName: 'GCash' },
  });

  expectNothingSaved(context);
});

test('a closed Budget Period is refused', async () => {
  const context = await setUp();
  const gcash = context.open('GCash', 1000);
  const period = context.addPeriod(march);
  expect(closeBudgetPeriod(context.unitOfWork, period, new Date(2026, 3, 2)).ok).toBe(true);

  expect(context.record(gcash, period, 100)).toEqual({ ok: false, error: 'PeriodClosed' });

  expectNothingSaved(context);
});

test('nothing is saved when the Posting cannot be saved', async () => {
  const context = await setUp();
  const gcash = context.open('GCash', 1000);
  const period = context.addPeriod(march);
  context.database.run(sql`
    CREATE TRIGGER break_entries BEFORE INSERT ON ledger_entry
    BEGIN SELECT RAISE(ABORT, 'entry could not be saved'); END
  `);

  expect(() => context.record(gcash, period, 100)).toThrow('entry could not be saved');

  expectNothingSaved(context);
});

test('the list is newest first: by date, then by the order of recording', async () => {
  const { repositories, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 100000);
  const period = addPeriod(march);
  record(gcash, period, 100, { name: 'Lunch', transactionDate: date('2026-03-14') });
  record(gcash, period, 100, { name: 'Bus', transactionDate: date('2026-03-15') });
  record(gcash, period, 100, { name: 'Coffee', transactionDate: date('2026-03-01') });
  record(gcash, period, 100, { name: 'Dinner', transactionDate: date('2026-03-15') });

  expect(
    listOutbound(repositories).map((day) => [
      day.date,
      day.transactions.map((transaction) => transaction.name),
    ]),
  ).toEqual([
    ['2026-03-15', ['Dinner', 'Bus']],
    ['2026-03-14', ['Lunch']],
    ['2026-03-01', ['Coffee']],
  ]);
});

test('a voided record is left out of the list', async () => {
  const { database, repositories, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 1000);
  record(gcash, addPeriod(march), 100);

  database.update(outboundTransaction).set({ isVoided: true }).run();

  expect(listOutbound(repositories)).toEqual([]);
});

test.each([
  ['both a Budget Period and a Sub-Period', true, true],
  ['neither a Budget Period nor a Sub-Period', false, false],
])('the database rejects a record with %s', async (_, hasPeriod, hasSubPeriod) => {
  const { database, open, unitOfWork } = await setUp();
  const walletId = open('GCash', 1000);
  const created = createBudgetPeriod(
    unitOfWork,
    { ...march, split: 'Weekly', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!created.ok) throw new Error('The Budget Period could not be created');
  const [{ id: subPeriodId }] = database.select().from(subPeriod).all();

  expect(() =>
    database
      .insert(outboundTransaction)
      .values({
        type: 'Variable',
        name: 'Groceries',
        amount: money(100),
        transactionDate: date('2026-03-15'),
        walletId,
        budgetPeriodId: hasPeriod ? created.value : null,
        subPeriodId: hasSubPeriod ? subPeriodId : null,
      })
      .run(),
  ).toThrow('outbound_transaction_one_period');
});

test.each([
  ['an unknown type', { type: 'DebtPayment' as OutboundType }, 'outbound_transaction_type_known'],
  ['an amount of zero', { amount: money(0) }, 'outbound_transaction_amount_positive'],
])('the database rejects %s', async (_, values, constraint) => {
  const { database, open, addPeriod } = await setUp();
  const walletId = open('GCash', 1000);
  const budgetPeriodId = addPeriod(march);

  expect(() =>
    database
      .insert(outboundTransaction)
      .values({
        type: 'Variable',
        amount: money(100),
        transactionDate: date('2026-03-15'),
        walletId,
        budgetPeriodId,
        ...values,
      })
      .run(),
  ).toThrow(constraint);
});

test('a Discretionary Expense is read back and posts to its own account', async () => {
  const { database, repositories, unitOfWork, open, addPeriod, balance } = await setUp();
  const gcash = open('GCash', 100000);

  const result = recordOutbound(
    unitOfWork,
    {
      type: 'Discretionary',
      name: '  Concert  ',
      occasion: '  Birthday  ',
      amount: money(30000),
      walletId: gcash,
      tag: { budgetPeriodId: addPeriod(march) },
      transactionDate: date('2026-03-15'),
    },
    NOW,
  );
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(balance(gcash)).toBe(70000);
  expect(getOutbound(repositories, result.value)).toMatchObject({
    type: 'Discretionary',
    name: 'Concert',
    occasion: 'Birthday',
    merchant: null,
    isEssential: null,
  });
  expect(expenseAccounts(database)).toEqual(['Discretionary']);
});

/** A Financial Out of ₱300.00 to an emergency fund on 15 March 2026. */
const emergencyFund = (
  walletId: WalletId,
  budgetPeriodId: BudgetPeriodId,
): CreateFinancialOut => ({
  type: 'Financial',
  targetAsset: 'Emergency Fund',
  assetType: 'Savings',
  amount: money(30000),
  walletId,
  tag: { budgetPeriodId },
  transactionDate: date('2026-03-15'),
});

test('a Financial Out is named by its target asset and posts to its own account', async () => {
  const { database, repositories, unitOfWork, open, addPeriod, balance } = await setUp();
  const gcash = open('GCash', 100000);

  const result = recordOutbound(
    unitOfWork,
    { ...emergencyFund(gcash, addPeriod(march)), targetAsset: '  Emergency Fund  ' },
    NOW,
  );
  if (!result.ok) throw new Error('The transaction could not be saved');

  expect(balance(gcash)).toBe(70000);
  expect(getOutbound(repositories, result.value)).toMatchObject({
    type: 'Financial',
    name: 'Emergency Fund',
    assetType: 'Savings',
    occasion: null,
    merchant: null,
    isEssential: null,
  });
  expect(listOutbound(repositories)[0].transactions).toMatchObject([{ name: 'Emergency Fund' }]);
  expect(database.select().from(outboundTransaction).all()).toMatchObject([{ name: null }]);
  expect(expenseAccounts(database)).toEqual(['Financial']);
});

test.each(['Discretionary', 'Financial'] as const)(
  'a %s transaction on a credit card raises what is owed',
  async (type) => {
    const { unitOfWork, open, addPeriod, balance } = await setUp();
    const card = open('Visa', 50000, 'CreditCard');
    const financial = emergencyFund(card, addPeriod(march));
    const { targetAsset, assetType, ...shared } = financial;

    const result = recordOutbound(
      unitOfWork,
      type === 'Financial' ? financial : { ...shared, type, name: 'Concert' },
      NOW,
    );

    expect(result.ok).toBe(true);
    expect(balance(card)).toBe(80000);
  },
);

test.each([
  ['a Discretionary Expense with no name', { type: 'Discretionary', name: ' ' }, 'NameRequired'],
  ['a Financial Out with no target asset', { targetAsset: ' ' }, 'TargetAssetRequired'],
  ['a Financial Out with no asset type', { assetType: null }, 'AssetTypeRequired'],
] as const)('%s is refused and nothing is saved', async (_, input, error) => {
  const context = await setUp();
  const gcash = context.open('GCash', 100000);
  const complete = emergencyFund(gcash, context.addPeriod(march));

  expect(
    recordOutbound(context.unitOfWork, { ...complete, ...input } as CreateOutbound, NOW),
  ).toEqual({ ok: false, error });

  expectNothingSaved(context);
});

test('the list can be narrowed to one type', async () => {
  const { repositories, unitOfWork, open, addPeriod, record } = await setUp();
  const gcash = open('GCash', 100000);
  const period = addPeriod(march);
  record(gcash, period, 100, { name: 'Lunch' });
  recordOutbound(unitOfWork, emergencyFund(gcash, period), NOW);
  const names = (type?: OutboundType) =>
    listOutbound(repositories, type).flatMap((day) => day.transactions.map(({ name }) => name));

  expect(names()).toEqual(['Emergency Fund', 'Lunch']);
  expect(names('Variable')).toEqual(['Lunch']);
  expect(names('Financial')).toEqual(['Emergency Fund']);
  expect(names('Discretionary')).toEqual([]);
});

test('the database rejects an unknown asset type', async () => {
  const { database, repositories, open, addPeriod, record } = await setUp();
  record(open('GCash', 1000), addPeriod(march), 100);
  const outboundId = OutboundIdSchema.parse(repositories.outbound.list()[0].id);

  expect(() =>
    database
      .insert(financialOut)
      .values({ outboundId, targetAsset: 'Gold', assetType: 'Gold' as AssetType })
      .run(),
  ).toThrow('financial_out_asset_type_known');
});

test('the open period containing the date is suggested', async () => {
  const { repositories, addPeriod } = await setUp();
  const marchPeriod = addPeriod(march);
  const aprilPeriod = addPeriod({ month: 4, year: 2026 });
  const suggest = (day: string) =>
    suggestedTag(listOpenPeriods(repositories), date(day))?.budgetPeriodId ?? null;

  expect(suggest('2026-03-01')).toBe(marchPeriod);
  expect(suggest('2026-03-31')).toBe(marchPeriod);
  expect(suggest('2026-04-01')).toBe(aprilPeriod);
  expect(suggest('2026-02-28')).toBeNull();
});

test('during the Late-Entry Days, last month’s dates suggest last month', async () => {
  const { repositories, unitOfWork, addPeriod, open, record } = await setUp();
  const marchPeriod = addPeriod(march);
  const aprilPeriod = addPeriod({ month: 4, year: 2026 });
  const lateEntryDay = new Date(2026, 3, 2);
  const suggest = (day: string) =>
    suggestedTag(listOpenPeriods(repositories), date(day))?.budgetPeriodId ?? null;

  expect(suggest('2026-03-30')).toBe(marchPeriod);
  expect(suggest('2026-04-02')).toBe(aprilPeriod);
  const late = record(
    open('GCash', 1000),
    marchPeriod,
    100,
    { transactionDate: date('2026-03-30') },
    lateEntryDay,
  );
  expect(late.ok).toBe(true);

  closeBudgetPeriod(unitOfWork, marchPeriod, lateEntryDay);

  expect(suggest('2026-03-30')).toBeNull();
  expect(listOpenPeriods(repositories).map((period) => period.id)).toEqual([aprilPeriod]);
});

test('with no open Budget Period, none is offered or suggested', async () => {
  const { repositories } = await setUp();

  expect(listOpenPeriods(repositories)).toEqual([]);
  expect(suggestedTag(listOpenPeriods(repositories), date('2026-03-15'))).toBeNull();
});

test('a date outside the chosen period can still be saved', async () => {
  const { open, addPeriod, record, balance } = await setUp();
  const gcash = open('GCash', 1000);

  const result = record(gcash, addPeriod(march), 100, { transactionDate: date('2026-02-20') });

  expect(result.ok).toBe(true);
  expect(balance(gcash)).toBe(900);
});

test.each([
  ['cash has left', 'Cash', { balance: 700, change: -300 }],
  ['is owed on a credit card', 'CreditCard', { balance: 1300, change: 300 }],
] as const)('a preview shows what %s, and saves nothing', async (_, walletType, effect) => {
  const context = await setUp();
  const walletId = context.open('Mine', 1000, walletType);

  expect(
    previewOutbound(context.repositories, { type: 'Variable', walletId, amount: money(300) }),
  ).toEqual({ ok: true, value: { walletName: 'Mine', walletType, ...effect } });

  expectNothingSaved(context);
});

test('a preview gives the shortfall of a Wallet that would go below zero', async () => {
  const { repositories, open } = await setUp();
  const walletId = open('Cash', 1000, 'Cash');

  expect(
    previewOutbound(repositories, { type: 'Variable', walletId, amount: money(1500) }),
  ).toEqual({
    ok: false,
    error: { type: 'InsufficientFunds', walletId, walletName: 'Cash', shortfall: 500 },
  });
});
