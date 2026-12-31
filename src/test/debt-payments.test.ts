import { eq } from 'drizzle-orm';

import { changeSplit } from '@/features/budgets-and-periods/application/change-split';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { addLoan } from '@/features/outbound-transactions/application/add-loan';
import { getDebtPayment } from '@/features/outbound-transactions/application/get-debt-payment';
import { getLoan } from '@/features/outbound-transactions/application/get-loan';
import { getPeriodSpending } from '@/features/outbound-transactions/application/get-period-spending';
import { listLoanPayments } from '@/features/outbound-transactions/application/list-loan-payments';
import { listOutbound, listSpending } from '@/features/outbound-transactions/application/list-outbound';
import { recordDebtPayment } from '@/features/outbound-transactions/application/record-debt-payment';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { CreateDebtPayment, CreateLoan } from '@/features/outbound-transactions/domain/loan.schema';
import { debtPayment } from '@/features/outbound-transactions/infrastructure/debt-payment.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { archiveWallet } from '@/features/wallets-and-ledger/application/change-wallet';
import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { ledgerEntry, ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { LoanIdSchema, type DebtPaymentId, type LoanId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

/** A database with a GCash Wallet of ₱500,000 and a March Budget Period split into weeks. */
async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const open = (name: string, openingBalance: number) => {
    const opened = openWallet(
      unitOfWork,
      {
        name,
        walletType: 'EWallet',
        openingBalance: money(openingBalance),
        openingDate: date('2026-01-31'),
      },
      NOW,
    );
    if (!opened.ok) throw new Error('The Wallet could not be opened');
    return opened.value;
  };
  const gcash = open('GCash', 50000000);

  const created = createBudgetPeriod(
    unitOfWork,
    { month: 3, year: 2026, split: 'Weekly', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!created.ok) throw new Error('The Budget Period could not be created');
  const march = created.value;

  /** Adds a Loan of 100,000 at 1.5% a month over 12 months, unless `input` says otherwise. */
  const add = (input: Partial<CreateLoan> = {}): LoanId => {
    const added = addLoan(
      unitOfWork,
      {
        name: 'Car loan',
        principal: money(10000000),
        interestRate: '1.5',
        rateUnit: 'Month',
        term: 12,
        interestType: 'ReducingBalance',
        replacedPayment: null,
        startDate: date('2026-01-15'),
        dueDay: 20,
        paymentsMade: 0,
        owedWhenAdded: null,
        ...input,
      },
      NOW,
    );
    if (!added.ok) throw new Error(added.error);
    return added.value;
  };

  const record = (loanId: LoanId | null, input: Partial<CreateDebtPayment> = {}) =>
    recordDebtPayment(
      unitOfWork,
      {
        type: 'DebtPayment',
        loanId,
        principal: money(766800),
        interest: money(150000),
        isExtra: false,
        walletId: gcash,
        tag: { budgetPeriodId: march },
        transactionDate: date('2026-03-10'),
        ...input,
      },
      NOW,
    );

  const pay = (loanId: LoanId, input: Partial<CreateDebtPayment> = {}): DebtPaymentId => {
    const result = record(loanId, input);
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.value;
  };

  const loanOf = (id: LoanId) => getLoan(repositories, id, NOW)!;
  const installmentsOf = (id: LoanId) =>
    listLoanPayments(repositories, id).map((one) => [one.date, one.installmentNumber]);
  const balanceOf = (id: number) => getWallet(repositories, id as typeof gcash)!.balance;
  const voidPayment = (id: DebtPaymentId) =>
    database.update(debtPayment).set({ isVoided: true }).where(eq(debtPayment.id, id)).run();
  /** The id of March's Sub-Period that starts on the 8th. */
  const secondWeek = () => repositories.subPeriods.list(march)[1].id;

  return {
    database,
    unitOfWork,
    repositories,
    gcash,
    march,
    open,
    add,
    record,
    pay,
    loanOf,
    installmentsOf,
    balanceOf,
    voidPayment,
    secondWeek,
  };
}

test('a payment leaves the Wallet as one amount, posted to the Debt Payment account', async () => {
  const { database, repositories, gcash, add, pay, loanOf, balanceOf } = await setUp();
  const car = add();

  const id = pay(car);

  expect(balanceOf(gcash)).toBe(50000000 - 916800);
  expect(loanOf(car)).toMatchObject({
    balance: 10000000 - 766800,
    remainingPayments: 11,
    isSettled: false,
    isMonthPaid: true,
    nextDueDate: '2026-04-20',
  });
  const [posting] = database
    .select()
    .from(ledgerPosting)
    .where(eq(ledgerPosting.sourceType, 'DebtPayment'))
    .all();
  expect(posting).toMatchObject({ sourceId: id, transactionDate: '2026-03-10' });
  expect(
    database.select().from(ledgerEntry).where(eq(ledgerEntry.postingId, posting.id)).all(),
  ).toMatchObject([
    { direction: 'Debit', amount: 916800, accountKind: 'Expense', accountName: 'DebtPayment' },
    { direction: 'Credit', amount: 916800, accountKind: 'Wallet', walletId: gcash },
  ]);
  expect(getWallet(repositories, gcash)!.entries[0]).toMatchObject({
    sourceType: 'DebtPayment',
    sourceId: id,
    change: -916800,
  });
});

test('a payment from a credit card adds to what is owed on it', async () => {
  const { unitOfWork, add, pay, balanceOf } = await setUp();
  const opened = openWallet(
    unitOfWork,
    {
      name: 'Visa',
      walletType: 'CreditCard',
      openingBalance: money(100000),
      openingDate: date('2026-01-31'),
    },
    NOW,
  );
  if (!opened.ok) throw new Error('The Wallet could not be opened');

  pay(add(), { walletId: opened.value });

  expect(balanceOf(opened.value)).toBe(100000 + 916800);
});

test('a payment is listed under its Loan’s name, newest first beside the other types', async () => {
  const { unitOfWork, repositories, gcash, march, add, pay } = await setUp();
  const car = add();
  const spend = (name: string, day: string) => {
    const result = recordOutbound(
      unitOfWork,
      {
        type: 'Variable',
        name,
        isEssential: true,
        amount: money(100),
        walletId: gcash,
        tag: { budgetPeriodId: march },
        transactionDate: date(day),
      },
      NOW,
    );
    if (!result.ok) throw new Error('The transaction could not be saved');
  };

  spend('Lunch', '2026-03-10');
  const id = pay(car);
  spend('Dinner', '2026-03-10');
  spend('Older', '2026-03-09');

  const names = (days: ReturnType<typeof listOutbound>) =>
    days.flatMap((day) => day.transactions.map((one) => one.name));
  expect(names(listOutbound(repositories))).toEqual(['Dinner', 'Car loan', 'Lunch', 'Older']);
  expect(names(listOutbound(repositories, 'Variable'))).toEqual(['Dinner', 'Lunch', 'Older']);
  expect(listOutbound(repositories, 'DebtPayment')).toEqual([
    {
      date: '2026-03-10',
      transactions: [
        {
          id,
          type: 'DebtPayment',
          name: 'Car loan',
          walletName: 'GCash',
          amount: 916800,
          date: '2026-03-10',
        },
      ],
    },
  ]);
});

test('everything about a payment is read back by its id', async () => {
  const { repositories, add, pay, secondWeek } = await setUp();
  const car = add({ paymentsMade: 5 });

  const id = pay(car, { tag: { subPeriodId: secondWeek() } });

  expect(getDebtPayment(repositories, id)).toEqual({
    id,
    type: 'DebtPayment',
    loanId: car,
    name: 'Car loan',
    walletName: 'GCash',
    amount: 916800,
    principal: 766800,
    interest: 150000,
    isExtra: false,
    installmentNumber: 6,
    term: 12,
    date: '2026-03-10',
    budgetPeriod: { month: 3, year: 2026 },
    subPeriod: { startDate: '2026-03-08', endDate: '2026-03-14' },
  });
  expect(getDebtPayment(repositories, (id + 1) as DebtPaymentId)).toBeNull();
});

test('a Loan paid to the end is settled and takes no more payments', async () => {
  const { repositories, add, record, pay, loanOf } = await setUp();
  const phone = add({ principal: money(1000000), interestRate: '0', term: 3 });

  pay(phone, { principal: money(333333), interest: money(0) });
  pay(phone, { principal: money(333333), interest: money(0) });
  pay(phone, { principal: money(333334), interest: money(0) });

  expect(loanOf(phone)).toMatchObject({
    balance: 0,
    remainingPayments: 0,
    isSettled: true,
    nextDueDate: null,
  });
  expect(listLoanPayments(repositories, phone).map((one) => one.installmentNumber)).toEqual([
    3, 2, 1,
  ]);
  expect(record(phone, { principal: money(0), interest: money(100) })).toEqual({
    ok: false,
    error: 'LoanSettled',
  });
});

test('an Extra Payment lowers what is owed, not the payments left, and has no number', async () => {
  const { repositories, add, pay, loanOf } = await setUp();
  const car = add();

  pay(car, { principal: money(1000000), interest: money(0), isExtra: true });

  expect(loanOf(car)).toMatchObject({
    balance: 9000000,
    remainingPayments: 12,
    isMonthPaid: false,
    nextDueDate: '2026-03-20',
  });
  expect(listLoanPayments(repositories, car)).toMatchObject([
    { amount: 1000000, isExtra: true, installmentNumber: null, walletName: 'GCash' },
  ]);
});

test('paying off everything early settles the Loan with payments left', async () => {
  const { add, pay, loanOf } = await setUp();
  const car = add();

  pay(car, { principal: money(10000000) });

  expect(loanOf(car)).toMatchObject({ balance: 0, remainingPayments: 11, isSettled: true });
});

test('a late entry renumbers the later payments', async () => {
  const { add, pay, installmentsOf } = await setUp();
  const car = add({ paymentsMade: 3 });

  pay(car, { transactionDate: date('2026-03-10') });
  expect(installmentsOf(car)).toEqual([['2026-03-10', 4]]);

  pay(car, { transactionDate: date('2026-02-20') });

  expect(installmentsOf(car)).toEqual([
    ['2026-03-10', 5],
    ['2026-02-20', 4],
  ]);
});

test('a Loan added partway is paid from what was owed then', async () => {
  const { add, pay, loanOf, installmentsOf } = await setUp();
  const car = add({ paymentsMade: 5 });

  pay(car, { principal: money(826062), interest: money(90739) });

  expect(loanOf(car)).toMatchObject({ balance: 6049242 - 826062, remainingPayments: 6 });
  expect(installmentsOf(car)).toEqual([['2026-03-10', 6]]);
});

test('a voided payment is left out of the balance, numbering, lists and totals', async () => {
  const { repositories, march, add, pay, voidPayment, loanOf, installmentsOf } = await setUp();
  const car = add();
  const first = pay(car, { transactionDate: date('2026-02-20') });
  pay(car);

  voidPayment(first);

  expect(loanOf(car)).toMatchObject({ balance: 10000000 - 766800, remainingPayments: 11 });
  expect(installmentsOf(car)).toEqual([['2026-03-10', 1]]);
  expect(listOutbound(repositories).map((day) => day.date)).toEqual(['2026-03-10']);
  expect(getPeriodSpending(repositories, march).total).toBe(916800);
  expect(listSpending(repositories, { totalOf: march })).toHaveLength(1);
});

test('payments count in Budget Period and Sub-Period totals and lists', async () => {
  const { unitOfWork, repositories, gcash, march, add, pay, secondWeek } = await setUp();
  const car = add();
  const week = secondWeek();
  const spend = recordOutbound(
    unitOfWork,
    {
      type: 'Variable',
      name: 'Lunch',
      isEssential: true,
      amount: money(100),
      walletId: gcash,
      tag: { subPeriodId: week },
      transactionDate: date('2026-03-10'),
    },
    NOW,
  );
  if (!spend.ok) throw new Error('The transaction could not be saved');

  pay(car, { tag: { subPeriodId: week } });
  pay(car, { principal: money(200), interest: money(0), isExtra: true });

  const spending = getPeriodSpending(repositories, march);
  expect(spending.total).toBe(917100);
  expect(spending.wholeMonth).toBe(200);
  expect(spending.subPeriods.get(week)).toBe(916900);
  const amounts = (scope: Parameters<typeof listSpending>[1]) =>
    listSpending(repositories, scope).flatMap((day) => day.transactions.map((one) => one.amount));
  expect(amounts({ totalOf: march })).toEqual([200, 916800, 100]);
  expect(amounts({ tag: { subPeriodId: week } })).toEqual([916800, 100]);
  expect(amounts({ tag: { budgetPeriodId: march } })).toEqual([200]);
});

test('a payment tagged to a Sub-Period locks the split, even once voided', async () => {
  const { unitOfWork, march, add, pay, voidPayment, secondWeek } = await setUp();
  const car = add();
  const daily = { split: 'Daily', splitLength: null } as const;

  voidPayment(pay(car, { tag: { subPeriodId: secondWeek() } }));

  expect(changeSplit(unitOfWork, march, daily)).toEqual({ ok: false, error: 'SplitLocked' });
});

test('a payment tagged to the whole month leaves the split free to change', async () => {
  const { unitOfWork, march, add, pay } = await setUp();
  pay(add());

  expect(changeSplit(unitOfWork, march, { split: 'Daily', splitLength: null }).ok).toBe(true);
});

test('a payment on the day the Loan started is taken', async () => {
  const { add, record } = await setUp();
  const car = add({ startDate: date('2026-03-10') });

  expect(record(car).ok).toBe(true);
});

test.each<[string, Partial<CreateDebtPayment>, string]>([
  ['principal above what is owed', { principal: money(10000001) }, 'PrincipalAboveOwed'],
  ['both parts zero', { principal: money(0), interest: money(0) }, 'AmountNotPositive'],
  ['principal below zero', { principal: money(-1) }, 'AmountNotPositive'],
  ['interest below zero', { interest: money(-1) }, 'AmountNotPositive'],
  ['parts above the largest amount', { interest: money(MAX_AMOUNT) }, 'AmountTooLarge'],
  ['a date before the Loan started', { transactionDate: date('2026-01-14') }, 'DateBeforeLoan'],
  ['a future date', { transactionDate: date('2026-03-16') }, 'FutureDate'],
  ['no Wallet', { walletId: null }, 'WalletRequired'],
  ['no Budget Period', { tag: null }, 'PeriodRequired'],
])('%s is refused and nothing is saved', async (_, input, error) => {
  const { database, repositories, add, record } = await setUp();
  const car = add();

  expect(record(car, input)).toEqual({ ok: false, error });

  expect(listLoanPayments(repositories, car)).toEqual([]);
  expect(
    database.select().from(ledgerPosting).where(eq(ledgerPosting.sourceType, 'DebtPayment')).all(),
  ).toEqual([]);
});

test('no Loan chosen is refused', async () => {
  const { record } = await setUp();

  expect(record(null)).toEqual({ ok: false, error: 'LoanRequired' });
});

test('a Loan that does not exist is a failure', async () => {
  const { record } = await setUp();

  expect(() => record(LoanIdSchema.parse(99))).toThrow();
});

test('a closed period, an archived Wallet and a Wallet going below zero are refused', async () => {
  const { database, unitOfWork, repositories, march, open, add, record } = await setUp();
  const car = add();
  const poor = open('Cash', 100);
  const empty = open('Old', 0);
  if (!archiveWallet(unitOfWork, empty).ok) throw new Error('The Wallet could not be archived');

  expect(record(car, { walletId: poor })).toMatchObject({
    ok: false,
    error: { type: 'InsufficientFunds', walletName: 'Cash', shortfall: 916700 },
  });
  expect(record(car, { walletId: empty })).toMatchObject({
    ok: false,
    error: { type: 'ArchivedWallet', walletName: 'Old' },
  });
  repositories.budgetPeriods.close(march, NOW.toISOString());
  expect(record(car)).toEqual({ ok: false, error: 'PeriodClosed' });

  expect(database.select().from(debtPayment).all()).toEqual([]);
});

test.each<[string, Partial<typeof debtPayment.$inferInsert> | 'bothPeriods']>([
  ['both periods', 'bothPeriods'],
  ['neither period', { budgetPeriodId: null }],
  ['principal below zero', { principal: money(-1) }],
  ['interest below zero', { interest: money(-1) }],
  ['both parts zero', { principal: money(0), interest: money(0) }],
  ['an unknown Loan', { loanId: LoanIdSchema.parse(99) }],
])('the database rejects %s', async (_, values) => {
  const { database, gcash, march, add, secondWeek } = await setUp();
  database.run('PRAGMA foreign_keys = ON');
  const valid: typeof debtPayment.$inferInsert = {
    loanId: add(),
    principal: money(100),
    interest: money(0),
    isExtra: false,
    transactionDate: date('2026-03-10'),
    walletId: gcash,
    budgetPeriodId: march,
  };
  const changed = values === 'bothPeriods' ? { subPeriodId: secondWeek() } : values;

  expect(() => database.insert(debtPayment).values(valid).run()).not.toThrow();
  expect(() => database.insert(debtPayment).values({ ...valid, ...changed }).run()).toThrow();
});

test('the name of a Loan settled by its payments can be used again', async () => {
  const { add, pay } = await setUp();
  pay(add(), { principal: money(10000000) });

  expect(() => add()).not.toThrow();
});
