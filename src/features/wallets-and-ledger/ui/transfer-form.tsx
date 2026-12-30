import { zodResolver } from '@hookform/resolvers/zod';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, YStack } from 'tamagui';
import { z } from 'zod';

import type { Currency } from '@/shared/domain/currency';
import type { WalletId } from '@/shared/domain/ids';
import { formatMoney, parseMoney } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { DateChoice } from '@/shared/ui/date-choice';
import { ErrorText, Field } from '@/shared/ui/form-field';
import { WalletPicker } from '@/shared/ui/wallet-picker';

import type { TransferReview } from '../application/review-transfer';
import type { TransferError } from '../application/transfer-money';
import { REMARKS_MAX_LENGTH } from '../domain/ledger.schema';
import type { CreateTransfer } from '../domain/transfer.schema';
import { TransferReviewStep } from './transfer-review-step';

const chosenWallet = z
  .custom<WalletId | null>()
  .refine((id): id is WalletId => id !== null, 'Choose a Wallet.');

const formSchema = z.object({
  fromWalletId: chosenWallet,
  toWalletId: chosenWallet,
  amount: z.string(),
  fee: z.string(),
  transactionDate: TransactionDateSchema,
  remarks: z.string(),
});

type FailedField = keyof z.input<typeof formSchema> | 'root';

/** The message for a refused Transfer, and the field it belongs under. */
function describeError(error: TransferError, currency: Currency): [FailedField, string] {
  if (typeof error !== 'string') {
    if (error.type === 'ArchivedWallet') return ['root', `${error.walletName} is archived.`];
    const shortfall = formatMoney(error.shortfall, currency);
    return ['root', `${error.walletName} would go below zero. It is short by ${shortfall}.`];
  }
  switch (error) {
    case 'SameWallet':
      return ['toWalletId', 'Choose a different Wallet.'];
    case 'AmountNotPositive':
      return ['amount', 'Enter an amount above zero.'];
    case 'NegativeFee':
      return ['fee', "The Transfer Fee can't be negative."];
    case 'AmountTooLarge':
      return ['amount', 'This amount is too large.'];
    case 'FutureDate':
      return ['transactionDate', "The date can't be in the future."];
    case 'RemarksTooLong':
      return ['remarks', `Use ${REMARKS_MAX_LENGTH} characters or fewer.`];
  }
}

type TransferFormProps = {
  currency: Currency;
  /** The Wallets money can be moved between. */
  wallets: { id: WalletId; name: string }[];
  onReview: (input: CreateTransfer) => Result<TransferReview, TransferError>;
  onSave: (input: CreateTransfer) => Result<unknown, TransferError>;
  onSaved: () => void;
};

/**
 * The fields of a new Transfer, followed by a review step that saves it. A refusal from
 * `onReview` or `onSave` is shown on the fields, and `onSaved` is called once it is saved.
 */
export function TransferForm({ currency, wallets, onReview, onSave, onSaved }: TransferFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fromWalletId: null,
      toWalletId: null,
      amount: '',
      fee: '',
      transactionDate: toTransactionDate(new Date()),
      remarks: '',
    },
  });
  const [reviewed, setReviewed] = useState<{ input: CreateTransfer; review: TransferReview } | null>(
    null,
  );
  const [isSaved, setIsSaved] = useState(false);
  // While reviewing, leaving the screen by any route returns to the fields.
  const disablePrevention = usePreventRemove(reviewed !== null && !isSaved, () =>
    setReviewed(null),
  );
  const fromWalletId = useWatch({ control, name: 'fromWalletId' });

  const showError = (error: TransferError) => {
    const [field, message] = describeError(error, currency);
    setError(field, { message });
  };

  const review = handleSubmit(({ amount, fee, ...values }) => {
    const input = {
      ...values,
      amount: parseMoney(amount, currency.decimals) ?? ZERO_MONEY,
      fee: parseMoney(fee, currency.decimals) ?? ZERO_MONEY,
    };
    const result = onReview(input);
    if (!result.ok) {
      showError(result.error);
      return;
    }
    Keyboard.dismiss();
    setReviewed({ input, review: result.value });
  });

  const save = (input: CreateTransfer) => {
    if (isSaved) return;
    const result = onSave(input);
    if (!result.ok) {
      setReviewed(null);
      showError(result.error);
      return;
    }
    setIsSaved(true);
    disablePrevention();
    onSaved();
  };

  if (reviewed) {
    return (
      <TransferReviewStep
        input={reviewed.input}
        review={reviewed.review}
        currency={currency}
        onBack={() => setReviewed(null)}
        onSave={() => save(reviewed.input)}
      />
    );
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <YStack gap={20} p={16}>
        <Controller
          control={control}
          name="fromWalletId"
          render={({ field }) => (
            <WalletPicker
              label="From"
              wallets={wallets}
              value={field.value}
              onChange={(id) => {
                field.onChange(id);
                if (getValues('toWalletId') === id) setValue('toWalletId', null);
              }}
              error={errors.fromWalletId?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="toWalletId"
          render={({ field }) => (
            <WalletPicker
              label="To"
              wallets={wallets}
              value={field.value}
              onChange={field.onChange}
              unavailableId={fromWalletId}
              error={errors.toWalletId?.message}
            />
          )}
        />

        <AmountField control={control} name="amount" label="Amount" currency={currency} />
        <AmountField
          control={control}
          name="fee"
          label="Transfer Fee"
          hint="optional"
          currency={currency}
        />

        <Field label="Date" error={errors.transactionDate?.message}>
          <Controller
            control={control}
            name="transactionDate"
            render={({ field }) => (
              <DateChoice
                label="Date"
                value={TransactionDateSchema.parse(field.value)}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        <Field label="Note, optional" error={errors.remarks?.message}>
          <Controller
            control={control}
            name="remarks"
            render={({ field }) => (
              <Input
                aria-label="Note"
                maxLength={REMARKS_MAX_LENGTH}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </Field>

        {errors.root && <ErrorText message={errors.root.message} />}
        <Button accessible onPress={() => review()}>
          Review
        </Button>
      </YStack>
    </ScrollView>
  );
}

type AmountFieldProps = {
  control: Control<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>;
  name: 'amount' | 'fee';
  label: string;
  /** Shown after the label. */
  hint?: string;
  currency: Currency;
};

/** One of the form's amounts, under its label and the currency's symbol. */
function AmountField({ control, name, label, hint, currency }: AmountFieldProps) {
  const heading = `${label} (${currency.symbol})${hint ? `, ${hint}` : ''}`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field label={heading} error={fieldState.error?.message}>
          <AmountInput
            label={label}
            currency={currency}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  );
}
