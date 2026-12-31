import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, Text, YStack } from 'tamagui';
import { z } from 'zod';

import { describePostingError } from '@/features/wallets-and-ledger/ui/posting-error';
import type { Currency } from '@/shared/domain/currency';
import type { BillId, LoanId, WalletId } from '@/shared/domain/ids';
import { addMoney, formatMoney, parseMoney, toAmountText } from '@/shared/domain/money';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Choice } from '@/shared/ui/choice';
import { DateChoice } from '@/shared/ui/date-choice';
import { DetailRow } from '@/shared/ui/detail-row';
import { Field } from '@/shared/ui/form-field';
import {
  CHOOSE_WALLET_MESSAGE,
  ChosenWalletSchema,
  WalletPicker,
} from '@/shared/ui/wallet-picker';

import type { StandingLoan } from '../application/get-loan';
import type { DebtPaymentError } from '../application/record-debt-payment';
import type { OutboundError } from '../application/record-outbound';
import type { Bill } from '../domain/bill.schema';
import { suggestedSplit } from '../domain/loan.rules';
import type { CreateDebtPayment } from '../domain/loan.schema';
import {
  AssetTypeSchema,
  type AssetType,
  type CreateOutbound,
  type SpendingType,
} from '../domain/outbound.schema';
import { suggestedTag, type PeriodTag, type TaggablePeriod } from '../domain/tagging.rules';
import { RECORDABLE_TYPES } from './outbound-type-labels';
import { PaidBillNote } from './paid-bill-note';
import { PeriodField } from './period-field';
import { RecordField } from './record-field';
import { SpendingPreview } from './spending-preview';

const BILL_REQUIRED = 'Choose a Bill.';
const LOAN_REQUIRED = 'Choose a Loan.';
const NAME_REQUIRED = 'Enter a name.';
const TARGET_ASSET_REQUIRED = 'Enter where the money went.';
const ASSET_TYPE_REQUIRED = 'Choose an asset type.';
const PERIOD_REQUIRED = 'Choose a Budget Period.';

/** Whether a transaction of this type has a name the user enters. */
const hasName = (type: SpendingType | null) => type === 'Variable' || type === 'Discretionary';

/** Runs a check even while other fields are invalid. */
const ALWAYS = () => true;

const formSchema = z
  .object({
    /** Null until the user picks a type. */
    type: z.custom<SpendingType | null>(),
    billId: z.custom<BillId | null>(),
    loanId: z.custom<LoanId | null>(),
    principal: z.string(),
    interest: z.string(),
    isExtra: z.boolean(),
    name: z.string(),
    merchant: z.string(),
    isEssential: z.boolean(),
    occasion: z.string(),
    targetAsset: z.string(),
    assetType: z.custom<AssetType | null>(),
    amount: z.string(),
    walletId: ChosenWalletSchema,
    transactionDate: TransactionDateSchema,
    /** The Budget Period or Sub-Period the user picked, or null while the choice follows the date. */
    tag: z.custom<PeriodTag | null>(),
  })
  .refine(({ type, billId }) => type !== 'Fixed' || billId !== null, {
    path: ['billId'],
    message: BILL_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ type, loanId }) => type !== 'DebtPayment' || loanId !== null, {
    path: ['loanId'],
    message: LOAN_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ type, name }) => !hasName(type) || name.trim() !== '', {
    path: ['name'],
    message: NAME_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ type, targetAsset }) => type !== 'Financial' || targetAsset.trim() !== '', {
    path: ['targetAsset'],
    message: TARGET_ASSET_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ type, assetType }) => type !== 'Financial' || assetType !== null, {
    path: ['assetType'],
    message: ASSET_TYPE_REQUIRED,
    when: ALWAYS,
  });

type FormValues = z.input<typeof formSchema>;
type FailedField = keyof FormValues;

type TextFieldProps = {
  control: Control<FormValues, unknown, z.output<typeof formSchema>>;
  name: 'name' | 'merchant' | 'occasion' | 'targetAsset';
  label: string;
  accessibilityLabel: string;
  placeholder?: string;
  /** Shown under the input. */
  hint?: string;
  error?: string;
};

/** A text input for one of the form's text values, under its label. */
function TextField({
  control,
  name,
  label,
  accessibilityLabel,
  placeholder,
  hint,
  error,
}: TextFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field label={label} error={error}>
          <Input
            aria-label={accessibilityLabel}
            placeholder={placeholder}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
          {hint !== undefined && (
            <Text fontSize={14} color="color-8">
              {hint}
            </Text>
          )}
        </Field>
      )}
    />
  );
}

type MoneyFieldProps = {
  control: Control<FormValues, unknown, z.output<typeof formSchema>>;
  name: 'amount' | 'principal' | 'interest';
  label: string;
  currency: Currency;
  error?: string;
  /** Called after the text changes. */
  onEdit?: () => void;
};

/** An amount input for one of the form's amounts, under its label and the currency's symbol. */
function MoneyField({ control, name, label, currency, error, onEdit }: MoneyFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field label={`${label} (${currency.symbol})`} error={error}>
          <AmountInput
            label={label}
            currency={currency}
            value={field.value}
            onChangeText={(text) => {
              field.onChange(text);
              onEdit?.();
            }}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  );
}

/** The message for a refused transaction, and the field it belongs under. */
function describeError(
  error: OutboundError | DebtPaymentError,
  type: SpendingType,
  currency: Currency,
): [FailedField, string] {
  if (typeof error !== 'string') return ['walletId', describePostingError(error, currency)];
  const amountField = type === 'DebtPayment' ? 'principal' : 'amount';
  switch (error) {
    case 'LoanRequired':
      return ['loanId', LOAN_REQUIRED];
    case 'LoanSettled':
      return ['loanId', 'This Loan is settled. Choose another one.'];
    case 'DateBeforeLoan':
      return ['transactionDate', "The date can't be before the Loan started."];
    case 'PrincipalAboveOwed':
      return ['principal', "Principal can't be more than what is still owed."];
    case 'BillRequired':
      return ['billId', BILL_REQUIRED];
    case 'BillStopped':
      return ['billId', 'This Bill is stopped. Choose another one.'];
    case 'NameRequired':
      return ['name', NAME_REQUIRED];
    case 'TargetAssetRequired':
      return ['targetAsset', TARGET_ASSET_REQUIRED];
    case 'AssetTypeRequired':
      return ['assetType', ASSET_TYPE_REQUIRED];
    case 'WalletRequired':
      return ['walletId', CHOOSE_WALLET_MESSAGE];
    case 'PeriodRequired':
      return ['tag', PERIOD_REQUIRED];
    case 'PeriodClosed':
      return ['tag', 'This Budget Period is closed. Choose another one.'];
    case 'AmountNotPositive': {
      const message =
        type === 'DebtPayment'
          ? 'Enter a principal or interest above zero.'
          : 'Enter an amount above zero.';
      return [amountField, message];
    }
    case 'AmountTooLarge':
      return [amountField, 'This amount is too large.'];
    case 'FutureDate':
      return ['transactionDate', "The date can't be in the future."];
  }
}

type OutboundFormProps = {
  currency: Currency;
  /** The Wallets money can be spent from. */
  wallets: { id: WalletId; name: string }[];
  /** The Budget Periods spending can be counted against. */
  periods: TaggablePeriod[];
  /** The Bills a Fixed Expense can pay. */
  bills: Bill[];
  /** A Bill the form starts out paying. */
  initialBill?: Bill;
  /** Every Loan. A Settled one is not offered. */
  loans: StandingLoan[];
  /** An unsettled Loan the form starts out paying. */
  initialLoan?: StandingLoan;
  onSubmit: (
    input: CreateOutbound | CreateDebtPayment,
  ) => Result<unknown, OutboundError | DebtPaymentError>;
  onCreatePeriod: () => void;
  onAddBill: () => void;
  onAddLoan: () => void;
  onSaved: () => void;
};

/**
 * The fields of a new transaction: its type, then once one is chosen the fields of that type and
 * those shared by all. Changing the type keeps the shared ones. The Budget Period or Sub-Period
 * follows the date until the user picks one, and with none open `onCreatePeriod` is offered.
 * Choosing a Bill for a Fixed Expense puts its usual amount in the amount, and with no Bills
 * `onAddBill` is offered. With `initialBill` the form starts as a payment of it. A Debt Payment
 * has a principal and an interest in place of the amount, both filled with the suggested parts when
 * a Loan is chosen, and with no Loans `onAddLoan` is offered. With `initialLoan` the form starts as
 * a payment of it. A refusal from `onSubmit` is shown on the fields, and `onSaved` is called once
 * it is saved. A refusal about the Wallet takes the place of the preview until the Wallet or the
 * amount spent changes.
 */
export function OutboundForm({
  currency,
  wallets,
  periods,
  bills,
  initialBill,
  loans,
  initialLoan,
  onSubmit,
  onCreatePeriod,
  onAddBill,
  onAddLoan,
  onSaved,
}: OutboundFormProps) {
  const usualAmountText = (bill: Bill) => toAmountText(bill.usualAmount, currency.decimals);
  const suggestedTexts = (loan: StandingLoan) => {
    const { principal, interest } = suggestedSplit(loan, loan);
    return {
      principal: toAmountText(principal, currency.decimals),
      interest: toAmountText(interest, currency.decimals),
    };
  };
  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: initialBill ? 'Fixed' : initialLoan ? 'DebtPayment' : null,
      billId: initialBill?.id ?? null,
      loanId: initialLoan?.id ?? null,
      ...(initialLoan ? suggestedTexts(initialLoan) : { principal: '', interest: '' }),
      isExtra: false,
      name: '',
      merchant: '',
      isEssential: true,
      occasion: '',
      targetAsset: '',
      assetType: null,
      amount: initialBill ? usualAmountText(initialBill) : '',
      walletId: null,
      transactionDate: toTransactionDate(new Date()),
      tag: null,
    },
  });
  const [isSaved, setIsSaved] = useState(false);
  const [type, billId, loanId, walletId, transactionDate, pickedTag] = useWatch({
    control,
    name: ['type', 'billId', 'loanId', 'walletId', 'transactionDate', 'tag'],
  });
  const [amount, principal, interest] = useWatch({
    control,
    name: ['amount', 'principal', 'interest'],
  });

  const chosenBill = bills.find((bill) => bill.id === billId);
  const payableLoans = loans.filter((loan) => !loan.isSettled || loan.id === loanId);
  const date = TransactionDateSchema.parse(transactionDate);
  const tag = pickedTag ?? suggestedTag(periods, date);
  const toAmount = (text: string): Money => parseMoney(text, currency.decimals) ?? ZERO_MONEY;
  const paid = addMoney(toAmount(principal), toAmount(interest));
  const spent = type === 'DebtPayment' ? paid : toAmount(amount);
  // Removes the period's error whenever the chosen or suggested period changes.
  useEffect(() => clearErrors('tag'), [tag?.budgetPeriodId, tag?.subPeriodId, clearErrors]);
  // Removes the chosen Wallet's error whenever the Wallet or the amount spent changes.
  useEffect(() => {
    if (walletId !== null) clearErrors('walletId');
  }, [walletId, spent, clearErrors]);

  const save = handleSubmit((values) => {
    if (isSaved || values.type === null) return;
    const { type } = values;
    const result = onSubmit(
      type === 'DebtPayment'
        ? {
            ...values,
            type,
            principal: toAmount(values.principal),
            interest: toAmount(values.interest),
            tag,
          }
        : { ...values, type, amount: toAmount(values.amount), tag },
    );
    if (!result.ok) {
      const [field, message] = describeError(result.error, type, currency);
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
        <Field label="Type">
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Choice
                options={RECORDABLE_TYPES.map((option) => ({
                  value: option.type,
                  label: option.label,
                  accessibilityLabel: `Type ${option.label}`,
                  description: option.description,
                }))}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        {type !== null && (
          <>
            {type === 'Fixed' && (
              <>
                <Controller
                  control={control}
                  name="billId"
                  render={({ field }) => (
                    <RecordField
                      label="Bill"
                      records={bills}
                      chosenId={field.value}
                      error={errors.billId?.message}
                      emptyMessage="You have no Bills to pay. Add one to record paying it."
                      addLabel="Add a Bill"
                      onChange={(bill) => {
                        if (bill.id === field.value) return;
                        clearErrors(['billId', 'amount']);
                        field.onChange(bill.id);
                        setValue('amount', usualAmountText(bill));
                      }}
                      onAdd={onAddBill}
                    />
                  )}
                />
                {!isSaved && chosenBill && <PaidBillNote bill={chosenBill} paidOn={date} />}
              </>
            )}

            {type === 'DebtPayment' && (
              <Controller
                control={control}
                name="loanId"
                render={({ field }) => (
                  <RecordField
                    label="Loan"
                    records={payableLoans}
                    chosenId={field.value}
                    error={errors.loanId?.message}
                    emptyMessage="You have no Loans to pay. Add one to record paying it."
                    addLabel="Add a Loan"
                    onChange={(loan) => {
                      if (loan.id === field.value) return;
                      clearErrors(['loanId', 'principal']);
                      field.onChange(loan.id);
                      const texts = suggestedTexts(loan);
                      setValue('principal', texts.principal);
                      setValue('interest', texts.interest);
                    }}
                    onAdd={onAddLoan}
                  />
                )}
              />
            )}

            {hasName(type) && (
              <TextField
                control={control}
                name="name"
                label="Name"
                accessibilityLabel="Name"
                error={errors.name?.message}
              />
            )}

            {type === 'Variable' && (
              <>
                <TextField
                  control={control}
                  name="merchant"
                  label="Merchant, optional"
                  accessibilityLabel="Merchant"
                />
                <Controller
                  control={control}
                  name="isEssential"
                  render={({ field }) => (
                    <Checkbox label="Essential" checked={field.value} onChange={field.onChange} />
                  )}
                />
              </>
            )}

            {type === 'Discretionary' && (
              <TextField
                control={control}
                name="occasion"
                label="Occasion, optional"
                accessibilityLabel="Occasion"
              />
            )}

            {type === 'Financial' && (
              <>
                <TextField
                  control={control}
                  name="targetAsset"
                  label="Target asset"
                  accessibilityLabel="Target asset"
                  placeholder="Such as Emergency Fund"
                  hint="Money sent to one of your own Wallets is a Transfer, not a Financial Out."
                  error={errors.targetAsset?.message}
                />
                <Field label="Asset type" error={errors.assetType?.message}>
                  <Controller
                    control={control}
                    name="assetType"
                    render={({ field }) => (
                      <Choice
                        options={AssetTypeSchema.options.map((option) => ({
                          value: option,
                          label: option,
                          accessibilityLabel: `Asset type ${option}`,
                        }))}
                        value={field.value}
                        onChange={(option) => {
                          clearErrors('assetType');
                          field.onChange(option);
                        }}
                      />
                    )}
                  />
                </Field>
              </>
            )}

            {type === 'DebtPayment' ? (
              <>
                <MoneyField
                  control={control}
                  name="principal"
                  label="Principal"
                  currency={currency}
                  error={errors.principal?.message}
                />
                <MoneyField
                  control={control}
                  name="interest"
                  label="Interest and charges"
                  currency={currency}
                  onEdit={() => clearErrors('principal')}
                />
                <DetailRow label="Total" value={formatMoney(paid, currency)} />
                <Controller
                  control={control}
                  name="isExtra"
                  render={({ field }) => (
                    <Checkbox
                      label="Extra payment"
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </>
            ) : (
              <MoneyField
                control={control}
                name="amount"
                label="Amount"
                currency={currency}
                error={errors.amount?.message}
              />
            )}

            <Controller
              control={control}
              name="walletId"
              render={({ field }) => (
                <WalletPicker
                  label="Wallet"
                  wallets={wallets}
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.walletId?.message}
                />
              )}
            />
            {!isSaved && !errors.walletId && (
              <SpendingPreview
                type={type}
                walletId={walletId}
                amount={spent}
                currency={currency}
              />
            )}

            <Field label="Date" error={errors.transactionDate?.message}>
              <Controller
                control={control}
                name="transactionDate"
                render={({ field }) => (
                  <DateChoice label="Date" value={date} onChange={field.onChange} />
                )}
              />
            </Field>

            <Controller
              control={control}
              name="tag"
              render={({ field }) => (
                <PeriodField
                  periods={periods}
                  tag={tag}
                  date={date}
                  error={errors.tag?.message}
                  onChange={field.onChange}
                  onCreatePeriod={onCreatePeriod}
                />
              )}
            />

            <Text fontSize={14} color="color-8">
              A saved transaction can&apos;t be edited yet. Check it before you save.
            </Text>
            <Button accessible onPress={() => save()}>
              Save
            </Button>
          </>
        )}
      </YStack>
    </ScrollView>
  );
}
