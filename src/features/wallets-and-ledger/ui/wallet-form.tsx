import NativeDatePicker from '@expo/ui/community/datetime-picker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, ScrollView } from 'react-native';
import { Button, Input, Text, XStack, YStack } from 'tamagui';
import { z } from 'zod';

import type { Currency } from '@/shared/domain/currency';
import { isAmountInput, negateMoney, parseMoney } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { TransactionDateSchema, type TransactionDate } from '@/shared/domain/transaction-date';
import {
  formatTransactionDate,
  toLocalMidnight,
  toTransactionDate,
} from '@/shared/lib/local-date';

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
              <Input
                aria-label={amountName}
                placeholder="0"
                keyboardType={currency.decimals === 0 ? 'number-pad' : 'decimal-pad'}
                value={field.value}
                onChangeText={(text) => {
                  const typed = text.replace(',', '.');
                  if (isAmountInput(typed, currency.decimals)) field.onChange(typed);
                }}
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

type FieldProps = { label: string; error?: string; children: ReactNode };

function Field({ label, error, children }: FieldProps) {
  return (
    <YStack gap={8}>
      <Text fontSize={14} color="color-8">
        {label}
      </Text>
      {children}
      {error && <ErrorText message={error} />}
    </YStack>
  );
}

function ErrorText({ message }: { message?: string }) {
  return (
    <Text role="alert" fontSize={14} color="red-600">
      {message}
    </Text>
  );
}

type ChoiceProps<T> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of radio buttons, of which the one holding `value` is checked. */
function Choice<T extends string | boolean>({ options, value, onChange }: ChoiceProps<T>) {
  return (
    <XStack role="radiogroup" flexWrap="wrap" gap={8}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked }}
            onPress={() => onChange(option.value)}>
            <Text
              px={14}
              py={10}
              rounded={20}
              borderWidth={1}
              borderColor={checked ? 'color' : 'border-color'}
              bg={checked ? 'color-2' : 'background'}
              fontWeight={checked ? '700' : '400'}
              color="color">
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </XStack>
  );
}

type DateChoiceProps = { value: TransactionDate; onChange: (value: TransactionDate) => void };

/** A button showing the date, which opens a calendar that goes no later than today. */
function DateChoice({ value, onChange }: DateChoiceProps) {
  // The instant the calendar was opened, or null while it is closed.
  const [openedAt, setOpenedAt] = useState<Date | null>(null);
  const close = () => setOpenedAt(null);
  const shown = formatTransactionDate(value);

  return (
    <>
      <Button accessible aria-label={`Opening date, ${shown}`} onPress={() => setOpenedAt(new Date())}>
        {shown}
      </Button>
      {openedAt && (
        <NativeDatePicker
          mode="date"
          presentation="dialog"
          value={toLocalMidnight(value)}
          maximumDate={openedAt}
          onValueChange={(_, picked: Date) => {
            close();
            onChange(toTransactionDate(picked));
          }}
          onDismiss={close}
        />
      )}
    </>
  );
}
