import NativeDatePicker from '@expo/ui/community/datetime-picker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView } from 'react-native';
import { Button, Input, Text, XStack, YStack } from 'tamagui';
import { z } from 'zod';

import type { Currency } from '@/shared/domain/currency';
import { isAmountInput, parseMoney } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { TransactionDateSchema, type TransactionDate } from '@/shared/domain/transaction-date';
import { toLocalMidnight, toTransactionDate } from '@/shared/lib/local-date';

import type { OpenWalletError } from '../application/open-wallet';
import {
  OpenableWalletTypeSchema,
  WALLET_NAME_MAX_LENGTH,
  type CreateWallet,
  type OpenableWalletType,
} from '../domain/wallet.schema';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(WALLET_NAME_MAX_LENGTH, `Use ${WALLET_NAME_MAX_LENGTH} characters or fewer.`),
  walletType: OpenableWalletTypeSchema,
  openingBalance: z.string(),
  openingDate: TransactionDateSchema,
});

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
      openingDate: toTransactionDate(new Date()),
    },
  });

  const save = handleSubmit(({ openingBalance, ...values }) => {
    const result = onSubmit({
      ...values,
      openingBalance: parseMoney(openingBalance, currency.decimals) ?? ZERO_MONEY,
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
            render={({ field }) => <TypeChoice value={field.value} onChange={field.onChange} />}
          />
        </Field>

        <Field
          label={`Opening Balance (${currency.symbol})`}
          error={errors.openingBalance?.message}>
          <Controller
            control={control}
            name="openingBalance"
            render={({ field }) => (
              <Input
                aria-label="Opening Balance"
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

type TypeChoiceProps = {
  value: OpenableWalletType;
  onChange: (value: OpenableWalletType) => void;
};

function TypeChoice({ value, onChange }: TypeChoiceProps) {
  return (
    <XStack role="radiogroup" flexWrap="wrap" gap={8}>
      {OpenableWalletTypeSchema.options.map((type) => {
        const checked = type === value;
        return (
          <Pressable
            key={type}
            accessibilityRole="radio"
            accessibilityLabel={WALLET_TYPE_LABELS[type].one}
            accessibilityState={{ checked }}
            onPress={() => onChange(type)}>
            <Text
              px={14}
              py={10}
              rounded={20}
              borderWidth={1}
              borderColor={checked ? 'color' : 'border-color'}
              bg={checked ? 'color-2' : 'background'}
              fontWeight={checked ? '700' : '400'}
              color="color">
              {WALLET_TYPE_LABELS[type].one}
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
  const shown = toLocalMidnight(value).toDateString();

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
