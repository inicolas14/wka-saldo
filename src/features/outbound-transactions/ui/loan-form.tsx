import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, Text, YStack } from 'tamagui';
import { z } from 'zod';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney, parseMoney, toAmountText } from '@/shared/domain/money';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { isDueDay } from '@/shared/lib/day-due';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { Choice } from '@/shared/ui/choice';
import { DateChoice } from '@/shared/ui/date-choice';
import { DetailRow } from '@/shared/ui/detail-row';
import { DigitsInput, toWholeNumber } from '@/shared/ui/digits-input';
import { Field } from '@/shared/ui/form-field';
import { NameField } from '@/shared/ui/name-field';

import type { LoanEditError } from '../application/change-loan';
import {
  isInterestRate,
  isTerm,
  MAX_TERM,
  calculatedMonthlyPayment,
  principalOwedAfter,
} from '../domain/loan.rules';
import {
  INTEREST_TYPES,
  RATE_UNITS,
  type CreateLoan,
  type InterestType,
  type Loan,
  type LoanTerms,
  type RateUnit,
} from '../domain/loan.schema';
import { NAME_REQUIRED } from './bill-name';
import { DUE_DAY_INVALID, DueDayField } from './due-day-field';
import { INTEREST_TYPE_DESCRIPTIONS, INTEREST_TYPE_LABELS } from './loan-labels';

const NAME_TAKEN = 'An unsettled Loan already has this name.';
const AMOUNT_NOT_POSITIVE = 'Enter an amount above zero.';
const AMOUNT_TOO_LARGE = 'This amount is too large.';
const RATE_INVALID = 'Enter a rate of 0 or more, such as 1.5.';
const INTEREST_TYPE_REQUIRED = 'Choose the interest type.';
const TERM_INVALID = `Enter a term from 1 to ${MAX_TERM} months.`;
const OWED_REQUIRED = 'Enter the principal still owed.';
const PAYMENT_REQUIRED = "Enter the lender's monthly payment.";
const OWED_BELOW_PAID = 'This is less than the principal already paid on this Loan.';
const TERM_BELOW_PAYMENTS = 'This is fewer than the payments already made on this Loan.';

/** Runs a check even while other fields are invalid. */
const ALWAYS = () => true;

/** Whether an amount field's text holds a number, not just a decimal point or nothing. */
const hasDigit = (text: string) => /\d/.test(text);

const formSchema = z
  .object({
    name: z.string(),
    lender: z.string(),
    principal: z.string(),
    interestRate: z.string(),
    rateUnit: z.custom<RateUnit>(),
    term: z.string(),
    interestType: z.custom<InterestType | null>(),
    startDate: z.custom<TransactionDate>(),
    dueDay: z.string(),
    paymentsMade: z.string(),
    /** The principal still owed as corrected, or null while it follows the calculation. */
    owedWhenAdded: z.custom<string | null>(),
    /** The lender's monthly payment, or null while the calculated one is used. */
    replacedPayment: z.custom<string | null>(),
  })
  .refine(({ name }) => name.trim() !== '', {
    path: ['name'],
    message: NAME_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ interestRate }) => isInterestRate(interestRate), {
    path: ['interestRate'],
    message: RATE_INVALID,
    when: ALWAYS,
  })
  .refine(({ term }) => isTerm(toWholeNumber(term)), {
    path: ['term'],
    message: TERM_INVALID,
    when: ALWAYS,
  })
  .refine(({ interestType }) => interestType !== null, {
    path: ['interestType'],
    message: INTEREST_TYPE_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ dueDay }) => isDueDay(toWholeNumber(dueDay)), {
    path: ['dueDay'],
    message: DUE_DAY_INVALID,
    when: ALWAYS,
  })
  .refine(
    ({ paymentsMade, owedWhenAdded }) =>
      Number(paymentsMade) === 0 || owedWhenAdded === null || hasDigit(owedWhenAdded),
    {
      path: ['owedWhenAdded'],
      message: OWED_REQUIRED,
      when: ALWAYS,
    },
  )
  .refine(({ replacedPayment }) => replacedPayment === null || hasDigit(replacedPayment), {
    path: ['replacedPayment'],
    message: PAYMENT_REQUIRED,
    when: ALWAYS,
  });

type FormValues = z.input<typeof formSchema>;

const RATE_UNIT_OPTIONS = RATE_UNITS.map((unit) => ({
  value: unit,
  label: `Per ${unit.toLowerCase()}`,
  accessibilityLabel: `Rate per ${unit.toLowerCase()}`,
}));

const INTEREST_TYPE_OPTIONS = INTEREST_TYPES.map((type) => ({
  value: type,
  label: INTEREST_TYPE_LABELS[type],
  description: INTEREST_TYPE_DESCRIPTIONS[type],
}));

/**
 * The message for a refused Loan, and the field it belongs under. `isPartway` says whether the
 * principal still owed is asked.
 */
function describeError(error: LoanEditError, isPartway: boolean): [keyof FormValues, string] {
  switch (error) {
    case 'NameRequired':
      return ['name', NAME_REQUIRED];
    case 'NameTaken':
      return ['name', NAME_TAKEN];
    case 'PrincipalNotPositive':
      return ['principal', AMOUNT_NOT_POSITIVE];
    case 'PrincipalTooLarge':
      return ['principal', AMOUNT_TOO_LARGE];
    case 'RateNegative':
    case 'RateInvalid':
      return ['interestRate', RATE_INVALID];
    case 'InterestTypeRequired':
      return ['interestType', INTEREST_TYPE_REQUIRED];
    case 'TermInvalid':
      return ['term', TERM_INVALID];
    case 'StartDateInFuture':
      return ['startDate', "The start date can't be in the future."];
    case 'DueDayInvalid':
      return ['dueDay', DUE_DAY_INVALID];
    case 'PaymentsMadeInvalid':
      return ['paymentsMade', 'Enter a whole number of payments.'];
    case 'PaymentsMadeAboveTerm':
      return ['paymentsMade', 'This is more than the term.'];
    case 'OwedNegative':
      return ['owedWhenAdded', OWED_REQUIRED];
    case 'OwedAbovePrincipal':
      return ['owedWhenAdded', 'This is more than the principal.'];
    case 'PaymentNotPositive':
      return ['replacedPayment', AMOUNT_NOT_POSITIVE];
    case 'PaymentTooLarge':
      return ['replacedPayment', AMOUNT_TOO_LARGE];
    case 'OwedBelowPaid':
      return [isPartway ? 'owedWhenAdded' : 'principal', OWED_BELOW_PAID];
    case 'TermBelowPaymentsMade':
      return ['term', TERM_BELOW_PAYMENTS];
  }
}

/** The terms typed, or null while any of them is missing. */
function typedTerms(
  values: Pick<FormValues, 'principal' | 'interestRate' | 'rateUnit' | 'term' | 'interestType'>,
  decimals: number,
): LoanTerms | null {
  const principal = parseMoney(values.principal, decimals);
  const term = toWholeNumber(values.term);
  const { interestRate, rateUnit, interestType } = values;
  if (!principal || !isInterestRate(interestRate) || !isTerm(term) || interestType === null) {
    return null;
  }
  return { principal, interestRate, rateUnit, term, interestType };
}

/** The values the form starts with: those of the Loan being edited, or blank ones. */
function startingValues(loan: Loan | undefined, decimals: number): FormValues {
  if (!loan) {
    return {
      name: '',
      lender: '',
      principal: '',
      interestRate: '',
      rateUnit: 'Month',
      term: '',
      interestType: null,
      startDate: toTransactionDate(new Date()),
      dueDay: '',
      paymentsMade: '',
      owedWhenAdded: null,
      replacedPayment: null,
    };
  }
  const { paymentsMade, owedWhenAdded, replacedPayment } = loan;
  const isCorrected =
    paymentsMade > 0 && owedWhenAdded !== principalOwedAfter(loan, paymentsMade);
  return {
    name: loan.name,
    lender: loan.lender ?? '',
    principal: toAmountText(loan.principal, decimals),
    interestRate: loan.interestRate,
    rateUnit: loan.rateUnit,
    term: String(loan.term),
    interestType: loan.interestType,
    startDate: loan.startDate,
    dueDay: String(loan.dueDay),
    paymentsMade: paymentsMade === 0 ? '' : String(paymentsMade),
    owedWhenAdded: isCorrected ? toAmountText(owedWhenAdded, decimals) : null,
    replacedPayment:
      replacedPayment === null ? null : toAmountText(replacedPayment, decimals),
  };
}

type LoanFormProps = {
  currency: Currency;
  /** The Loan being edited. Without one the fields start blank. */
  loan?: Loan;
  onSubmit: (input: CreateLoan) => Result<unknown, LoanEditError>;
  onSaved: () => void;
};

/**
 * The fields of a Loan with a Save button. The monthly payment the terms work out to is shown
 * once they are filled in, and can be replaced with the lender's figure or gone back to. With
 * payments already made, the principal still owed is asked too, filled in from the terms, or with
 * the saved figure when the Loan being edited has one that differs from them and the payments
 * made are unchanged. A refusal from
 * `onSubmit` is shown under its field, and `onSaved` is called once the Loan is
 * saved.
 */
export function LoanForm({ currency, loan, onSubmit, onSaved }: LoanFormProps) {
  const starting = startingValues(loan, currency.decimals);
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: starting,
  });
  const [isSaved, setIsSaved] = useState(false);
  const [principal, interestRate, rateUnit, term, interestType, paymentsMade, replacedPayment] =
    useWatch({
      control,
      name: [
        'principal',
        'interestRate',
        'rateUnit',
        'term',
        'interestType',
        'paymentsMade',
        'replacedPayment',
      ],
    });
  const terms = typedTerms(
    { principal, interestRate, rateUnit, term, interestType },
    currency.decimals,
  );
  const calculatedPayment = terms && calculatedMonthlyPayment(terms);
  const paymentsMadeCount = Number(paymentsMade);
  const amountText = (amount: Money | null) =>
    amount === null ? '' : toAmountText(amount, currency.decimals);
  const calculatedOwed = amountText(terms && principalOwedAfter(terms, paymentsMadeCount));
  const toAmount = (text: string) => parseMoney(text, currency.decimals) ?? ZERO_MONEY;

  // A correction of the principal owed typed here is dropped once the calculated figure changes.
  // A saved correction shows for as long as the payments made are those it was saved with.
  const savedCorrection = paymentsMade === starting.paymentsMade ? starting.owedWhenAdded : null;
  useEffect(() => {
    setValue('owedWhenAdded', savedCorrection);
    clearErrors('owedWhenAdded');
  }, [calculatedOwed, savedCorrection, setValue, clearErrors]);

  const save = handleSubmit((values) => {
    if (isSaved) return;
    const isPartway = Number(values.paymentsMade) > 0;
    const result = onSubmit({
      name: values.name,
      lender: values.lender,
      principal: toAmount(values.principal),
      interestRate: values.interestRate,
      rateUnit: values.rateUnit,
      term: toWholeNumber(values.term),
      interestType: values.interestType,
      replacedPayment:
        values.replacedPayment === null ? null : toAmount(values.replacedPayment),
      startDate: values.startDate,
      dueDay: toWholeNumber(values.dueDay),
      paymentsMade: Number(values.paymentsMade),
      owedWhenAdded:
        isPartway && values.owedWhenAdded !== null ? toAmount(values.owedWhenAdded) : null,
    });
    if (!result.ok) {
      const [field, message] = describeError(result.error, isPartway);
      setError(field, { message });
      return;
    }
    setIsSaved(true);
    Keyboard.dismiss();
    onSaved();
  });

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <YStack gap={20} p={16}>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <NameField
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.name?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="lender"
          render={({ field }) => (
            <Field label="Lender, optional">
              <Input
                aria-label="Lender"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="principal"
          render={({ field }) => (
            <Field
              label={`Principal, the amount borrowed (${currency.symbol})`}
              error={errors.principal?.message}>
              <AmountInput
                label="Principal"
                currency={currency}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="interestRate"
          render={({ field }) => (
            <Field label="Interest rate (%)" error={errors.interestRate?.message}>
              <Input
                aria-label="Interest rate"
                placeholder="0"
                keyboardType="decimal-pad"
                value={field.value}
                onChangeText={(text) => {
                  const typed = text.replace(',', '.');
                  if (typed === '' || typed === '.' || isInterestRate(typed)) field.onChange(typed);
                }}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Field label="The rate is">
          <Controller
            control={control}
            name="rateUnit"
            render={({ field }) => (
              <Choice options={RATE_UNIT_OPTIONS} value={field.value} onChange={field.onChange} />
            )}
          />
        </Field>

        <Controller
          control={control}
          name="term"
          render={({ field }) => (
            <Field label="Term in months" error={errors.term?.message}>
              <DigitsInput
                label="Term in months"
                maxDigits={4}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Field label="Interest type" error={errors.interestType?.message}>
          <Controller
            control={control}
            name="interestType"
            render={({ field }) => (
              <Choice
                options={INTEREST_TYPE_OPTIONS}
                value={field.value}
                onChange={(type) => {
                  clearErrors('interestType');
                  field.onChange(type);
                }}
              />
            )}
          />
        </Field>

        <Field label="Start date" error={errors.startDate?.message}>
          <Controller
            control={control}
            name="startDate"
            render={({ field }) => (
              <DateChoice label="Start date" value={field.value} onChange={field.onChange} />
            )}
          />
        </Field>

        <Controller
          control={control}
          name="dueDay"
          render={({ field }) => (
            <DueDayField
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.dueDay?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="paymentsMade"
          render={({ field }) => (
            <Field label="Payments already made" error={errors.paymentsMade?.message}>
              <DigitsInput
                label="Payments already made"
                placeholder="0"
                maxDigits={4}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        {paymentsMadeCount > 0 && (
          <Controller
            control={control}
            name="owedWhenAdded"
            render={({ field }) => (
              <Field
                label={`Principal still owed (${currency.symbol})`}
                error={errors.owedWhenAdded?.message}>
                <AmountInput
                  label="Principal still owed"
                  currency={currency}
                  value={field.value ?? calculatedOwed}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                />
                <Text fontSize={14} color="color-8">
                  This excludes future interest.
                </Text>
              </Field>
            )}
          />
        )}

        {replacedPayment === null ? (
          <YStack gap={8}>
            {calculatedPayment === null ? (
              <Text fontSize={14} color="color-8">
                The monthly payment is worked out from the principal, interest rate, term and
                interest type.
              </Text>
            ) : (
              <>
                <DetailRow
                  label="Monthly payment"
                  value={formatMoney(calculatedPayment, currency)}
                />
                <Button
                  accessible
                  onPress={() => setValue('replacedPayment', amountText(calculatedPayment))}>
                  {"Use the lender's figure"}
                </Button>
              </>
            )}
          </YStack>
        ) : (
          <YStack gap={8}>
            <Controller
              control={control}
              name="replacedPayment"
              render={({ field }) => (
                <Field
                  label={`Monthly payment (${currency.symbol})`}
                  error={errors.replacedPayment?.message}>
                  <AmountInput
                    label="Monthly payment"
                    currency={currency}
                    value={field.value ?? ''}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                  />
                </Field>
              )}
            />
            <Button
              accessible
              onPress={() => {
                clearErrors('replacedPayment');
                setValue('replacedPayment', null);
              }}>
              Use the calculated payment
            </Button>
          </YStack>
        )}

        <Button accessible onPress={() => save()}>
          Save
        </Button>
      </YStack>
    </ScrollView>
  );
}
