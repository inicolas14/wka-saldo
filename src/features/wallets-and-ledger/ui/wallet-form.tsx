import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView } from 'react-native';
import { Button, Input, YStack } from 'tamagui';
import { z } from 'zod';

import type { Currency } from '@/shared/domain/currency';
import { negateMoney, parseMoney } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import { AmountInput } from '@/shared/ui/amount-input';
import { Choice } from '@/shared/ui/choice';
import { DateChoice } from '@/shared/ui/date-choice';
import { ErrorText, Field } from '@/shared/ui/form-field';

import type { OpenWalletError } from '../application/open-wallet';
import { WALLET_NAME_MAX_LENGTH, WalletTypeSchema, type CreateWallet } from '../domain/wallet.schema';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(WALLET_NAME_MAX_LENGTH, `Use ${WALLET_NAME_MAX_LENGTH} characters or fewer.`),
  walletType: WalletTypeSchema,
  openingBalance: z.string(),
  /** Whether the bank owes the user. Read only for a credit card. */
  overpaid: z.boolean(),
  openingDate: TransactionDateSchema,
});

const TYPE_OPTIONS = WalletTypeSchema.options.map((type) => ({
  value: type,
  label: WALLET_TYPE_LABELS[type].one,
}));

const OVERPAID_OPTIONS = [
  { value: false, label: 'I owe the bank' },
  { value: true, label: 'The bank owes me' },
];

/** What the amount field asks for, which depends on the type and on who owes whom. */
function amountLabel(isCard: boolean, bankOwes: boolean): string {
  if (!isCard) return 'Opening Balance';
  return bankOwes ? 'How much does the bank owe you?' : 'How much do you owe?';
}

type FailedField = 'name' | 'openingBalance' | 'openingDate' | 'root';

/** The message for a refused Wallet, and the field it belongs under. */
function describeError(error: OpenWalletError): [FailedField, string] {
  switch (error) {
    case 'InvalidName':
      return ['name', `Use a name of 1 to ${WALLET_NAME_MAX_LENGTH} characters.`];
    case 'NameTaken':
      return ['name', 'An active Wallet already has this name.'];
    case 'NegativeBalance':
      return ['openingBalance', "The Opening Balance can't be negative."];
    case 'AmountTooLarge':
      return ['openingBalance', 'This amount is too large.'];
    case 'FutureDate':
      return ['openingDate', "The opening date can't be in the future."];
    default:
      return ['root', "The Wallet couldn't be saved."];
  }
}

type WalletFormProps = {
  currency: Currency;
  onSubmit: (input: CreateWallet) => { ok: true } | { ok: false; error: OpenWalletError };
  onSaved: () => void;
};

/**
 * The fields of a new Wallet with a Save button. `onSubmit` is called with valid input; a refusal
 * it returns is shown under its field, and `onSaved` is called otherwise.
 */
export function WalletForm({ currency, onSubmit, onSaved }: WalletFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      walletType: 'Cash',
      openingBalance: '',
      overpaid: false,
      openingDate: toTransactionDate(new Date()),
    },
  });

  const [walletType, overpaid] = useWatch({ control, name: ['walletType', 'overpaid'] });
  const isCard = walletType === 'CreditCard';
  const bankOwes = isCard && overpaid;
  const amountName = amountLabel(isCard, bankOwes);

  const save = handleSubmit(({ name, walletType, openingBalance, openingDate }) => {
    const typed = parseMoney(openingBalance, currency.decimals) ?? ZERO_MONEY;
    const result = onSubmit({
      name,
      walletType,
      openingDate,
      openingBalance: bankOwes ? negateMoney(typed) : typed,
    });
    if (result.ok) {
      onSaved();
      return;
    }
    const [field, message] = describeError(result.error);
    setError(field, { message });
  });

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <YStack gap={20} p={16}>
        <Field label="Name" error={errors.name?.message}>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <Input
                aria-label="Name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </Field>

        <Field label="Type">
          <Controller
            control={control}
            name="walletType"
            render={({ field }) => (
              <Choice options={TYPE_OPTIONS} value={field.value} onChange={field.onChange} />
            )}
          />
        </Field>

        {isCard && (
          <Field label="Card balance">
            <Controller
              control={control}
              name="overpaid"
              render={({ field }) => (
                <Choice options={OVERPAID_OPTIONS} value={field.value} onChange={field.onChange} />
              )}
            />
          </Field>
        )}

        <Field label={`${amountName} (${currency.symbol})`} error={errors.openingBalance?.message}>
          <Controller
            control={control}
            name="openingBalance"
            render={({ field }) => (
              <AmountInput
                label={amountName}
                currency={currency}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </Field>

        <Field label="Opening date" error={errors.openingDate?.message}>
          <Controller
            control={control}
            name="openingDate"
            render={({ field }) => (
              <DateChoice
                label="Opening date"
                value={TransactionDateSchema.parse(field.value)}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        {errors.root && <ErrorText message={errors.root.message} />}
        <Button accessible onPress={() => save()}>
          Save
        </Button>
      </YStack>
    </ScrollView>
  );
}
