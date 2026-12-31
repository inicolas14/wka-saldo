import { addLoan } from '@/features/outbound-transactions/application/add-loan';
import { getLoan } from '@/features/outbound-transactions/application/get-loan';
import { listLoans } from '@/features/outbound-transactions/application/list-loans';
import type { CreateLoan } from '@/features/outbound-transactions/domain/loan.schema';
import { loan } from '@/features/outbound-transactions/infrastructure/loan.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { LoanIdSchema } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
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

  /** Adds a Loan of 100,000 at 1.5% a month over 12 months, unless `input` says otherwise. */
  const add = (input: Partial<CreateLoan> = {}) =>
    addLoan(
      unitOfWork,
      {
        name: 'Car loan',
        principal: money(10000000),
        interestRate: '1.5',
        rateUnit: 'Month',
        term: 12,
        interestType: 'ReducingBalance',
        replacedPayment: null,
        startDate: date('2026-03-15'),
        dueDay: 20,
        paymentsMade: 0,
        owedWhenAdded: null,
        ...input,
      },
      NOW,
    );

  return { database, unitOfWork, repositories, add };
}

test('a new Loan is listed owing its principal, with its payment and next due date', async () => {
  const { repositories, add } = await setUp();

  const added = add({ name: '  Car loan ', lender: ' BPI ', interestRate: '1.50' });

  expect(added.ok).toBe(true);
  expect(listLoans(repositories, NOW)).toEqual([
    {
      id: added.ok && added.value,
      name: 'Car loan',
      lender: 'BPI',
      principal: 10000000,
      interestRate: '1.50',
      rateUnit: 'Month',
      term: 12,
      interestType: 'ReducingBalance',
      replacedPayment: null,
      startDate: '2026-03-15',
      dueDay: 20,
      paymentsMade: 0,
      owedWhenAdded: 10000000,
      balance: 10000000,
      remainingPayments: 12,
      calculatedPayment: 916800,
      monthlyPayment: 916800,
      isSettled: false,
      currentMonth: { month: 3, year: 2026 },
      isMonthPaid: false,
      nextDueDate: '2026-03-20',
    },
  ]);
});

test('a Loan added partway owes what is left after the payments made', async () => {
  const { repositories, add } = await setUp();

  add({ startDate: date('2025-10-01'), paymentsMade: 5 });

  expect(listLoans(repositories, NOW)).toMatchObject([
    { paymentsMade: 5, owedWhenAdded: 6049242, balance: 6049242, remainingPayments: 7 },
  ]);
});

test('the principal still owed can be corrected', async () => {
  const { repositories, add } = await setUp();

  add({ paymentsMade: 5, owedWhenAdded: money(6000000) });

  expect(listLoans(repositories, NOW)).toMatchObject([{ balance: 6000000 }]);
});

test("the lender's figure replaces the calculated payment", async () => {
  const { repositories, add } = await setUp();

  add({ replacedPayment: money(917500) });

  expect(listLoans(repositories, NOW)).toMatchObject([
    { replacedPayment: 917500, calculatedPayment: 916800, monthlyPayment: 917500 },
  ]);
});

test('a Loan is read back by its id', async () => {
  const { repositories, add } = await setUp();
  const added = add();
  if (!added.ok) throw new Error('The Loan could not be added');

  expect(getLoan(repositories, added.value, NOW)).toMatchObject({
    name: 'Car loan',
    lender: null,
    nextDueDate: '2026-03-20',
  });
  expect(getLoan(repositories, LoanIdSchema.parse(99), NOW)).toBeNull();
});

test('Loans are listed soonest due first, then by name, with Settled ones last', async () => {
  const { repositories, add } = await setUp();

  add({ name: 'Paid off', paymentsMade: 12 });
  add({ name: 'Phone', dueDay: 2 });
  add({ name: 'motor', dueDay: 16 });
  add({ name: 'House', dueDay: 16 });

  expect(listLoans(repositories, NOW).map((one) => [one.name, one.nextDueDate])).toEqual([
    ['House', '2026-03-16'],
    ['motor', '2026-03-16'],
    ['Phone', '2026-04-02'],
    ['Paid off', null],
  ]);
});

test('an unsettled Loan already having the name, ignoring case, refuses another', async () => {
  const { repositories, add } = await setUp();
  add({ name: 'Préstamo' });

  expect(add({ name: ' PRÉSTAMO ' })).toEqual({ ok: false, error: 'NameTaken' });
  expect(listLoans(repositories, NOW)).toHaveLength(1);
});

test('the name of a Settled Loan can be used again', async () => {
  const { repositories, add } = await setUp();
  add({ paymentsMade: 12 });

  expect(add().ok).toBe(true);
  expect(listLoans(repositories, NOW)).toHaveLength(2);
});

test.each<[string, Partial<CreateLoan>, string]>([
  ['a blank name', { name: '  ' }, 'NameRequired'],
  ['a principal of zero', { principal: money(0) }, 'PrincipalNotPositive'],
  ['a principal above the largest', { principal: money(MAX_AMOUNT + 1) }, 'PrincipalTooLarge'],
  ['a negative rate', { interestRate: '-1.5' }, 'RateNegative'],
  ['no rate', { interestRate: '' }, 'RateInvalid'],
  ['a rate that is not a number', { interestRate: '1.5%' }, 'RateInvalid'],
  ['no interest type', { interestType: null }, 'InterestTypeRequired'],
  ['a term of zero', { term: 0 }, 'TermInvalid'],
  ['no term', { term: null }, 'TermInvalid'],
  ['part of a month of term', { term: 1.5 }, 'TermInvalid'],
  ['a start date in the future', { startDate: date('2026-03-16') }, 'StartDateInFuture'],
  ['no due day', { dueDay: null }, 'DueDayInvalid'],
  ['due day 32', { dueDay: 32 }, 'DueDayInvalid'],
  ['fewer than no payments made', { paymentsMade: -1 }, 'PaymentsMadeInvalid'],
  ['more payments made than the term', { paymentsMade: 13 }, 'PaymentsMadeAboveTerm'],
  ['less than nothing owed', { owedWhenAdded: money(-1) }, 'OwedNegative'],
  ['more owed than the principal', { owedWhenAdded: money(10000001) }, 'OwedAbovePrincipal'],
  ['a payment of zero', { replacedPayment: money(0) }, 'PaymentNotPositive'],
  ['a payment above the largest', { replacedPayment: money(MAX_AMOUNT + 1) }, 'PaymentTooLarge'],
])('%s is refused and nothing is saved', async (_, input, error) => {
  const { repositories, add } = await setUp();

  expect(add(input)).toEqual({ ok: false, error });
  expect(listLoans(repositories, NOW)).toEqual([]);
});

test.each<[string, Partial<typeof loan.$inferInsert>]>([
  ['a principal of zero', { principal: money(0), owedWhenAdded: money(0) }],
  ['a negative rate', { interestRate: '-1' }],
  ['an unknown rate unit', { rateUnit: 'Week' as 'Year' }],
  ['an unknown interest type', { interestType: 'Flat' as 'AddOn' }],
  ['a term of zero', { term: 0 }],
  ['more payments made than the term', { paymentsMade: 13 }],
  ['more owed than the principal', { owedWhenAdded: money(101) }],
  ['less than nothing owed', { owedWhenAdded: money(-1) }],
  ['a replaced payment of zero', { replacedPayment: money(0) }],
  ['a due day of 32', { dueDay: 32 }],
])('the database rejects %s', async (_, values) => {
  const { database } = await setUp();
  const valid: typeof loan.$inferInsert = {
    name: 'Car loan',
    nameKey: 'car loan',
    principal: money(100),
    interestRate: '1.5',
    rateUnit: 'Month',
    term: 12,
    interestType: 'AddOn',
    startDate: date('2026-03-01'),
    dueDay: 1,
    paymentsMade: 0,
    owedWhenAdded: money(100),
  };

  expect(() => database.insert(loan).values({ ...valid, ...values }).run()).toThrow();
});

test('adding a Loan changes no Wallet and posts nothing', async () => {
  const { database, unitOfWork, repositories, add } = await setUp();
  const opened = openWallet(
    unitOfWork,
    {
      name: 'GCash',
      walletType: 'EWallet',
      openingBalance: money(200000),
      openingDate: date('2026-03-01'),
    },
    NOW,
  );
  if (!opened.ok) throw new Error('The Wallet could not be opened');
  const before = {
    totals: repositories.ledger.totalsFor(opened.value),
    postings: database.select().from(ledgerPosting).all(),
  };

  expect(add().ok).toBe(true);

  expect(repositories.ledger.totalsFor(opened.value)).toEqual(before.totals);
  expect(database.select().from(ledgerPosting).all()).toEqual(before.postings);
});
