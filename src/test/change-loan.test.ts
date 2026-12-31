import { eq } from 'drizzle-orm';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { addLoan } from '@/features/outbound-transactions/application/add-loan';
import { deleteLoan, editLoan } from '@/features/outbound-transactions/application/change-loan';
import { getLoan } from '@/features/outbound-transactions/application/get-loan';
import { listLoans } from '@/features/outbound-transactions/application/list-loans';
import { recordDebtPayment } from '@/features/outbound-transactions/application/record-debt-payment';
import type { CreateDebtPayment, CreateLoan } from '@/features/outbound-transactions/domain/loan.schema';
import { debtPayment } from '@/features/outbound-transactions/infrastructure/debt-payment.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { type DebtPaymentId, type LoanId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

/** A Loan of 100,000 at 1.5% a month over 12 months. */
const CAR_LOAN: CreateLoan = {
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
};

/** A database with a GCash Wallet of ₱500,000 and a March Budget Period. */
async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const opened = openWallet(
    unitOfWork,
    {
      name: 'GCash',
      walletType: 'EWallet',
      openingBalance: money(50000000),
      openingDate: date('2026-01-31'),
    },
    NOW,
  );
  if (!opened.ok) throw new Error('The Wallet could not be opened');
  const gcash = opened.value;

  const created = createBudgetPeriod(
    unitOfWork,
    { month: 3, year: 2026, split: 'Whole', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!created.ok) throw new Error('The Budget Period could not be created');
  const march = created.value;

  /** Adds `CAR_LOAN` with `input` in place of its details. */
  const add = (input: Partial<CreateLoan> = {}): LoanId => {
    const added = addLoan(unitOfWork, { ...CAR_LOAN, ...input }, NOW);
    if (!added.ok) throw new Error(added.error);
    return added.value;
  };

  /** Edits the Loan to `CAR_LOAN` with `input` in place of its details. */
  const edit = (id: LoanId, input: Partial<CreateLoan> = {}) =>
    editLoan(unitOfWork, id, { ...CAR_LOAN, ...input }, NOW);

  const pay = (loanId: LoanId, input: Partial<CreateDebtPayment> = {}): DebtPaymentId => {
    const result = recordDebtPayment(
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
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.value;
  };

  const loanOf = (id: LoanId) => getLoan(repositories, id, NOW)!;
  const voidPayment = (id: DebtPaymentId) =>
    database.update(debtPayment).set({ isVoided: true }).where(eq(debtPayment.id, id)).run();

  return { database, unitOfWork, repositories, gcash, add, edit, pay, loanOf, voidPayment };
}

test('every detail of a Loan can be edited, and what is owed follows', async () => {
  const { add, edit, loanOf } = await setUp();
  const car = add();

  const edited = edit(car, {
    name: ' Motorcycle ',
    lender: ' BPI ',
    principal: money(5000000),
    interestRate: '12',
    rateUnit: 'Year',
    term: 12,
    interestType: 'AddOn',
    startDate: date('2026-02-01'),
    dueDay: 5,
    paymentsMade: 5,
  });

  expect(edited.ok).toBe(true);
  expect(loanOf(car)).toMatchObject({
    name: 'Motorcycle',
    lender: 'BPI',
    principal: 5000000,
    interestRate: '12',
    rateUnit: 'Year',
    interestType: 'AddOn',
    startDate: '2026-02-01',
    dueDay: 5,
    paymentsMade: 5,
    owedWhenAdded: 2916667,
    balance: 2916667,
    remainingPayments: 7,
    monthlyPayment: 466667,
    nextDueDate: '2026-04-05',
  });
});

test('an edit leaving less principal owed than has been paid since is refused', async () => {
  const { add, edit, pay, loanOf } = await setUp();
  const car = add();
  pay(car);
  pay(car, { principal: money(100000), interest: money(0), isExtra: true });

  expect(edit(car, { principal: money(866799) })).toEqual({ ok: false, error: 'OwedBelowPaid' });
  expect(loanOf(car)).toMatchObject({ principal: 10000000, balance: 9133200 });

  expect(edit(car, { principal: money(866800) }).ok).toBe(true);
  expect(loanOf(car)).toMatchObject({ balance: 0, isSettled: true });
});

test('a term below the payments made, before and since adding, is refused', async () => {
  const { add, edit, pay, loanOf } = await setUp();
  const car = add({ paymentsMade: 5 });
  pay(car, { principal: money(100000) });
  pay(car, { principal: money(100000) });
  pay(car, { principal: money(100000), isExtra: true });

  expect(edit(car, { paymentsMade: 5, term: 6 })).toEqual({
    ok: false,
    error: 'TermBelowPaymentsMade',
  });
  expect(loanOf(car)).toMatchObject({ term: 12, remainingPayments: 5 });

  expect(edit(car, { paymentsMade: 5, term: 7 }).ok).toBe(true);
  expect(loanOf(car)).toMatchObject({ term: 7, remainingPayments: 0, isSettled: false });
});

test('a voided payment holds back neither the principal nor the term', async () => {
  const { add, edit, pay, voidPayment } = await setUp();
  const car = add();
  voidPayment(pay(car));

  expect(edit(car, { principal: money(100), term: 1, paymentsMade: 1 }).ok).toBe(true);
});

test('a Loan cannot be renamed to another unsettled Loan’s name, ignoring case', async () => {
  const { add, edit, loanOf } = await setUp();
  add({ name: 'Préstamo' });
  const car = add();

  expect(edit(car, { name: ' PRÉSTAMO ' })).toEqual({ ok: false, error: 'NameTaken' });
  expect(loanOf(car).name).toBe('Car loan');

  expect(edit(car, { name: 'CAR LOAN' }).ok).toBe(true);
  expect(loanOf(car).name).toBe('CAR LOAN');
});

test('a Loan can take a Settled Loan’s name', async () => {
  const { add, edit } = await setUp();
  add({ name: 'Phone', paymentsMade: 12 });

  expect(edit(add(), { name: 'Phone' }).ok).toBe(true);
});

test('a Settled Loan whose name another now has can be edited only while it stays Settled', async () => {
  const { add, edit, loanOf } = await setUp();
  const old = add({ paymentsMade: 12 });
  add();

  expect(edit(old, { paymentsMade: 12, lender: 'BPI' }).ok).toBe(true);
  expect(edit(old, { paymentsMade: 11 })).toEqual({ ok: false, error: 'NameTaken' });
  expect(loanOf(old)).toMatchObject({ isSettled: true, lender: 'BPI' });

  expect(edit(old, { paymentsMade: 11, name: 'Old car loan' }).ok).toBe(true);
  expect(loanOf(old)).toMatchObject({ isSettled: false, balance: 903251 });
});

test('a Settled Loan cannot be renamed to an unsettled Loan’s name', async () => {
  const { add, edit } = await setUp();
  add({ name: 'Phone' });
  const old = add({ paymentsMade: 12 });

  expect(edit(old, { paymentsMade: 12, name: 'Phone' })).toEqual({
    ok: false,
    error: 'NameTaken',
  });
});

// 100,000 over 24 months at 1% a month.
test.each<[string, Partial<CreateLoan>, number]>([
  ['A calculated payment is worked out again', {}, 470735],
  ['A replaced payment stays', { replacedPayment: money(917500) }, 917500],
])('%s when the term and rate change', async (_, replaced, monthlyPayment) => {
  const { add, edit, pay, loanOf } = await setUp();
  const car = add(replaced);
  pay(car);

  expect(edit(car, { ...replaced, term: 24, interestRate: '1' }).ok).toBe(true);

  expect(loanOf(car)).toMatchObject({
    calculatedPayment: 470735,
    monthlyPayment,
    balance: 9233200,
    remainingPayments: 23,
  });
});

test('going back to the calculated payment drops the replaced one', async () => {
  const { add, edit, loanOf } = await setUp();
  const car = add({ replacedPayment: money(917500) });

  edit(car, { replacedPayment: null });

  expect(loanOf(car)).toMatchObject({ replacedPayment: null, monthlyPayment: 916800 });
});

test('an edit settles a Loan, and a Settled Loan that owes money again can be paid', async () => {
  const { add, edit, pay, loanOf } = await setUp();
  const car = add();
  pay(car);

  edit(car, { principal: money(766800) });
  expect(loanOf(car)).toMatchObject({ balance: 0, isSettled: true, nextDueDate: null });

  edit(car, { principal: money(866800) });
  expect(loanOf(car)).toMatchObject({
    balance: 100000,
    isSettled: false,
    nextDueDate: '2026-04-20',
  });
  expect(() => pay(car, { principal: money(100000) })).not.toThrow();
});

test('editing a Loan keeps its payments’ amounts, changes no Wallet and posts nothing', async () => {
  const { database, repositories, gcash, add, edit, pay } = await setUp();
  const car = add();
  pay(car);
  const saved = () => ({
    payments: database.select().from(debtPayment).all(),
    totals: repositories.ledger.totalsFor(gcash),
    postings: database.select().from(ledgerPosting).all(),
  });
  const before = saved();

  expect(edit(car, { principal: money(20000000), interestRate: '2' }).ok).toBe(true);

  expect(saved()).toEqual(before);
});

test('a Loan with no payments is deleted', async () => {
  const { unitOfWork, repositories, add } = await setUp();
  const car = add();
  const phone = add({ name: 'Phone' });

  expect(deleteLoan(unitOfWork, car)).toEqual({ ok: true, value: car });

  expect(listLoans(repositories, NOW).map((loan) => loan.id)).toEqual([phone]);
});

test.each([
  ['a payment', false],
  ['only a voided payment', true],
])('a Loan with %s cannot be deleted', async (_, isVoided) => {
  const { unitOfWork, repositories, add, pay, voidPayment } = await setUp();
  const car = add();
  const payment = pay(car);
  if (isVoided) voidPayment(payment);

  expect(deleteLoan(unitOfWork, car)).toEqual({ ok: false, error: 'HasPayments' });

  expect(listLoans(repositories, NOW)).toHaveLength(1);
});

test('deleting a Loan changes no Wallet and posts nothing', async () => {
  const { database, unitOfWork, repositories, gcash, add } = await setUp();
  const car = add();
  const saved = () => ({
    totals: repositories.ledger.totalsFor(gcash),
    postings: database.select().from(ledgerPosting).all(),
  });
  const before = saved();

  expect(deleteLoan(unitOfWork, car).ok).toBe(true);

  expect(saved()).toEqual(before);
});
