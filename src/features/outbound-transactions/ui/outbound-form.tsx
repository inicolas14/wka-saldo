import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, Text, YStack } from 'tamagui';
import { z } from 'zod';

import { describePostingError } from '@/features/wallets-and-ledger/ui/posting-error';
import type { Currency } from '@/shared/domain/currency';
import type { BillId, WalletId } from '@/shared/domain/ids';
import { parseMoney, toAmountText } from '@/shared/domain/money';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Choice } from '@/shared/ui/choice';
import { DateChoice } from '@/shared/ui/date-choice';
import { Field } from '@/shared/ui/form-field';
import {
  CHOOSE_WALLET_MESSAGE,
  ChosenWalletSchema,
  WalletPicker,
} from '@/shared/ui/wallet-picker';

import type { OutboundError } from '../application/record-outbound';
import type { Bill } from '../domain/bill.schema';
import {
  AssetTypeSchema,
  type AssetType,
  type CreateOutbound,
  type RecordableType,
} from '../domain/outbound.schema';
import { suggestedTag, type PeriodTag, type TaggablePeriod } from '../domain/tagging.rules';
import { BillField } from './bill-field';
import { RECORDABLE_TYPES } from './outbound-type-labels';
import { PaidBillNote } from './paid-bill-note';
import { PeriodField } from './period-field';
import { SpendingPreview } from './spending-preview';

const BILL_REQUIRED = 'Choose a Bill.';
const NAME_REQUIRED = 'Enter a name.';
const TARGET_ASSET_REQUIRED = 'Enter where the money went.';
const ASSET_TYPE_REQUIRED = 'Choose an asset type.';
const PERIOD_REQUIRED = 'Choose a Budget Period.';

/** Whether a transaction of this type has a name the user enters. */
const hasName = (type: RecordableType | null) => type === 'Variable' || type === 'Discretionary';

/** Runs a check even while other fields are invalid. */
const ALWAYS = () => true;

const formSchema = z
  .object({
    /** Null until the user picks a type. */
    type: z.custom<RecordableType | null>(),
    billId: z.custom<BillId | null>(),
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

/** The message for a refused transaction, and the field it belongs under. */
function describeError(error: OutboundError, currency: Currency): [FailedField, string] {
  if (typeof error !== 'string') return ['walletId', describePostingError(error, currency)];
  switch (error) {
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
    case 'AmountNotPositive':
      return ['amount', 'Enter an amount above zero.'];
    case 'AmountTooLarge':
      return ['amount', 'This amount is too large.'];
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
  onSubmit: (input: CreateOutbound) => Result<unknown, OutboundError>;
  onCreatePeriod: () => void;
  onAddBill: () => void;
  onSaved: () => void;
};

/**
 * The fields of a new transaction: its type, then once one is chosen the fields of that type and
 * those shared by all. Changing the type keeps the shared ones. The Budget Period or Sub-Period
 * follows the date until the user picks one, and with none open `onCreatePeriod` is offered.
 * Choosing a Bill for a Fixed Expense puts its usual amount in the amount, and with no Bills
 * `onAddBill` is offered. With `initialBill` the form starts as a payment of it. A refusal from
 * `onSubmit` is shown on the fields, and `onSaved` is called once it is saved.
 */
export function OutboundForm({
  currency,
  wallets,
  periods,
  bills,
  initialBill,
  onSubmit,
  onCreatePeriod,
  onAddBill,
  onSaved,
}: OutboundFormProps) {
  const usualAmountText = (bill: Bill) => toAmountText(bill.usualAmount, currency.decimals);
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
      type: initialBill ? 'Fixed' : null,
      billId: initialBill?.id ?? null,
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
  const [type, billId, walletId, amount, transactionDate, pickedTag] = useWatch({
    control,
    name: ['type', 'billId', 'walletId', 'amount', 'transactionDate', 'tag'],
  });

  const chosenBill = bills.find((bill) => bill.id === billId);
  const date = TransactionDateSchema.parse(transactionDate);
  const tag = pickedTag ?? suggestedTag(periods, date);
  const toAmount = (text: string): Money => parseMoney(text, currency.decimals) ?? ZERO_MONEY;
  // Removes the period's error whenever the chosen or suggested period changes.
  useEffect(() => clearErrors('tag'), [tag?.budgetPeriodId, tag?.subPeriodId, clearErrors]);

  const save = handleSubmit((values) => {
    if (isSaved || values.type === null) return;
    const result = onSubmit({
      ...values,
      type: values.type,
      amount: toAmount(values.amount),
      tag,
    });
    if (!result.ok) {
      const [field, message] = describeError(result.error, currency);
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
                    <BillField
                      bills={bills}
                      billId={field.value}
                      error={errors.billId?.message}
                      onChange={(bill) => {
                        if (bill.id === field.value) return;
                        clearErrors(['billId', 'amount']);
                        field.onChange(bill.id);
                        setValue('amount', usualAmountText(bill));
                      }}
                      onAddBill={onAddBill}
                    />
                  )}
                />
                {!isSaved && chosenBill && <PaidBillNote bill={chosenBill} paidOn={date} />}
              </>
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

            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <Field label={`Amount (${currency.symbol})`} error={errors.amount?.message}>
                  <AmountInput
                    label="Amount"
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
              name="walletId"
              render={({ field }) => (
                <WalletPicker
                  label="Wallet"
                  wallets={wallets}
                  value={field.value}
                  onChange={(id) => {
                    clearErrors('walletId');
                    field.onChange(id);
                  }}
                  error={errors.walletId?.message}
                />
              )}
            />
            {!isSaved && (
              <SpendingPreview
                type={type}
                walletId={walletId}
                amount={toAmount(amount)}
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
