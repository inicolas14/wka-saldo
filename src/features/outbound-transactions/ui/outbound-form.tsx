import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, Text, YStack } from 'tamagui';
import { z } from 'zod';

import { containsDate } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type { BudgetPeriod } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import { describePostingError } from '@/features/wallets-and-ledger/ui/posting-error';
import type { Currency } from '@/shared/domain/currency';
import type { BudgetPeriodId, WalletId } from '@/shared/domain/ids';
import { parseMoney } from '@/shared/domain/money';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Choice } from '@/shared/ui/choice';
import { DateChoice } from '@/shared/ui/date-choice';
import { Field, WarningText } from '@/shared/ui/form-field';
import {
  CHOOSE_WALLET_MESSAGE,
  ChosenWalletSchema,
  WalletPicker,
} from '@/shared/ui/wallet-picker';

import type { OutboundError } from '../application/record-outbound';
import type { CreateOutbound } from '../domain/outbound.schema';
import { suggestedPeriodId } from '../domain/tagging.rules';
import { SpendingPreview } from './spending-preview';

const NAME_REQUIRED = 'Enter a name.';
const PERIOD_REQUIRED = 'Choose a Budget Period.';

const formSchema = z.object({
  name: z.string().trim().min(1, NAME_REQUIRED),
  merchant: z.string(),
  isEssential: z.boolean(),
  amount: z.string(),
  walletId: ChosenWalletSchema,
  transactionDate: TransactionDateSchema,
  /** The period the user picked, or null while the choice follows the date. */
  budgetPeriodId: z.custom<BudgetPeriodId | null>(),
});

type FailedField = keyof z.input<typeof formSchema>;

/** The message for a refused transaction, and the field it belongs under. */
function describeError(error: OutboundError, currency: Currency): [FailedField, string] {
  if (typeof error !== 'string') return ['walletId', describePostingError(error, currency)];
  switch (error) {
    case 'NameRequired':
      return ['name', NAME_REQUIRED];
    case 'WalletRequired':
      return ['walletId', CHOOSE_WALLET_MESSAGE];
    case 'PeriodRequired':
      return ['budgetPeriodId', PERIOD_REQUIRED];
    case 'PeriodClosed':
      return ['budgetPeriodId', 'This Budget Period is closed. Choose another one.'];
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
  periods: BudgetPeriod[];
  onSubmit: (input: CreateOutbound) => Result<unknown, OutboundError>;
  onCreatePeriod: () => void;
  onSaved: () => void;
};

/**
 * The fields of a new Variable Expense. The Budget Period follows the date until the user picks
 * one, and with none open `onCreatePeriod` is offered. A refusal from `onSubmit` is shown on the
 * fields, and `onSaved` is called once it is saved.
 */
export function OutboundForm({
  currency,
  wallets,
  periods,
  onSubmit,
  onCreatePeriod,
  onSaved,
}: OutboundFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      merchant: '',
      isEssential: true,
      amount: '',
      walletId: null,
      transactionDate: toTransactionDate(new Date()),
      budgetPeriodId: null,
    },
  });
  const [isSaved, setIsSaved] = useState(false);
  const [walletId, amount, transactionDate, pickedPeriodId] = useWatch({
    control,
    name: ['walletId', 'amount', 'transactionDate', 'budgetPeriodId'],
  });

  const date = TransactionDateSchema.parse(transactionDate);
  const periodId = pickedPeriodId ?? suggestedPeriodId(periods, date);
  const period = periods.find((candidate) => candidate.id === periodId);
  const toAmount = (text: string): Money => parseMoney(text, currency.decimals) ?? ZERO_MONEY;
  // Removes the period's error whenever the chosen or suggested period changes.
  useEffect(() => clearErrors('budgetPeriodId'), [periodId, clearErrors]);

  const save = handleSubmit((values) => {
    if (isSaved) return;
    const result = onSubmit({
      ...values,
      type: 'Variable',
      amount: toAmount(values.amount),
      budgetPeriodId: periodId,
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
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <Field label="Name" error={errors.name?.message}>
              <Input
                aria-label="Name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="merchant"
          render={({ field }) => (
            <Field label="Merchant, optional">
              <Input
                aria-label="Merchant"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="isEssential"
          render={({ field }) => (
            <Checkbox label="Essential" checked={field.value} onChange={field.onChange} />
          )}
        />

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
            type="Variable"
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

        <Field label="Budget Period" error={errors.budgetPeriodId?.message}>
          {periods.length === 0 ? (
            <YStack gap={8}>
              <Text fontSize={16} color="color">
                Spending is counted against a Budget Period, and none is open. Create one to save
                this.
              </Text>
              <Button accessible onPress={onCreatePeriod}>
                Create a Budget Period
              </Button>
            </YStack>
          ) : (
            <Controller
              control={control}
              name="budgetPeriodId"
              render={({ field }) => (
                <Choice
                  options={periods.map((option) => ({
                    value: option.id,
                    label: formatMonth(option),
                    accessibilityLabel: `Budget Period ${formatMonth(option)}`,
                  }))}
                  value={periodId}
                  onChange={field.onChange}
                />
              )}
            />
          )}
          {period && !containsDate(period, date) && (
            <WarningText
              message={`This date is outside ${formatMonth(period)}. You can still save it there.`}
            />
          )}
        </Field>

        <Text fontSize={14} color="color-8">
          A saved transaction can&apos;t be edited yet. Check it before you save.
        </Text>
        <Button accessible onPress={() => save()}>
          Save
        </Button>
      </YStack>
    </ScrollView>
  );
}
