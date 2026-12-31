import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Keyboard, ScrollView } from 'react-native';
import { Button, Input, YStack } from 'tamagui';
import { z } from 'zod';

import { monthOf } from '@/features/budgets-and-periods/domain/budget-period.rules';
import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import { parseMoney, toAmountText } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { toTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { AmountInput } from '@/shared/ui/amount-input';
import { Choice } from '@/shared/ui/choice';
import { Field } from '@/shared/ui/form-field';

import type { BillError } from '../application/add-bill';
import { isDueDay, nextDueDate, nextDueMonths } from '../domain/bill.rules';
import {
  BILL_REPEATS,
  type Bill,
  type CreateBill,
  type MonthsBetween,
} from '../domain/bill.schema';
import { NAME_REQUIRED, NAME_TAKEN } from './bill-name';
import { BILL_REPEAT_LABELS } from './bill-repeat-labels';

const DUE_MONTH_REQUIRED = 'Choose the month it is next due.';
const DUE_DAY_INVALID = 'Enter a day from 1 to 31.';

/** Runs a check even while other fields are invalid. */
const ALWAYS = () => true;

/** The day typed, or null when nothing is. */
const toDueDay = (text: string): number | null => (text === '' ? null : Number(text));

const formSchema = z
  .object({
    name: z.string(),
    provider: z.string(),
    amount: z.string(),
    monthsBetween: z.custom<MonthsBetween>(),
    /** The month picked, 1 to 12, or null when none is. */
    dueMonth: z.custom<number | null>(),
    dueDay: z.string(),
  })
  .refine(({ name }) => name.trim() !== '', {
    path: ['name'],
    message: NAME_REQUIRED,
    when: ALWAYS,
  })
  .refine(({ dueDay }) => isDueDay(toDueDay(dueDay)), {
    path: ['dueDay'],
    message: DUE_DAY_INVALID,
    when: ALWAYS,
  })
  .refine(({ monthsBetween, dueMonth }) => monthsBetween === 1 || dueMonth !== null, {
    path: ['dueMonth'],
    message: DUE_MONTH_REQUIRED,
    when: ALWAYS,
  });

type FormValues = z.input<typeof formSchema>;

const REPEAT_OPTIONS = BILL_REPEATS.map((months) => ({
  value: months,
  label: BILL_REPEAT_LABELS[months],
  accessibilityLabel: `Repeats ${BILL_REPEAT_LABELS[months].toLowerCase()}`,
}));

/** The message for a refused Bill, and the field it belongs under. */
function describeError(error: BillError): [keyof FormValues, string] {
  switch (error) {
    case 'NameRequired':
      return ['name', NAME_REQUIRED];
    case 'NameTaken':
      return ['name', NAME_TAKEN];
    case 'AmountNotPositive':
      return ['amount', 'Enter an amount above zero.'];
    case 'AmountTooLarge':
      return ['amount', 'This amount is too large.'];
    case 'DueMonthRequired':
      return ['dueMonth', DUE_MONTH_REQUIRED];
    case 'DueDayInvalid':
      return ['dueDay', DUE_DAY_INVALID];
  }
}

/** The values the form starts with: those of the Bill being edited, or blank ones. */
function startingValues(bill: Bill | undefined, currency: Currency): FormValues {
  if (!bill) {
    return {
      name: '',
      provider: '',
      amount: '',
      monthsBetween: 1,
      dueMonth: null,
      dueDay: '',
    };
  }
  const { name, provider, usualAmount, monthsBetween, dueMonth, dueDay } = bill;
  return {
    name,
    provider: provider ?? '',
    amount: toAmountText(usualAmount, currency.decimals),
    monthsBetween,
    dueMonth:
      dueMonth === null ? null : monthOf(nextDueDate(bill, toTransactionDate(new Date()))).month,
    dueDay: String(dueDay),
  };
}

type BillFormProps = {
  currency: Currency;
  /** The Bill being edited. Without one the fields start blank. */
  bill?: Bill;
  onSubmit: (input: CreateBill) => Result<unknown, BillError>;
  onSaved: () => void;
};

/**
 * The fields of a Bill with a Save button. The month it is next due is asked only when it
 * isn't monthly, among the months that can be next for the due day typed. A refusal from
 * `onSubmit` is shown under its field, and `onSaved` is called once the Bill is saved.
 */
export function BillForm({ currency, bill, onSubmit, onSaved }: BillFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: startingValues(bill, currency),
  });
  const [isSaved, setIsSaved] = useState(false);
  const [monthsBetween, dueDayText] = useWatch({ control, name: ['monthsBetween', 'dueDay'] });
  const typedDay = toDueDay(dueDayText);
  const dueMonths = nextDueMonths(
    monthsBetween,
    isDueDay(typedDay) ? typedDay : null,
    toTransactionDate(new Date()),
  );

  const save = handleSubmit((values) => {
    if (isSaved) return;
    const result = onSubmit({
      name: values.name,
      provider: values.provider,
      usualAmount: parseMoney(values.amount, currency.decimals) ?? ZERO_MONEY,
      monthsBetween: values.monthsBetween,
      // A month picked earlier counts only while it is still offered.
      dueMonth: dueMonths.some(({ month }) => month === values.dueMonth) ? values.dueMonth : null,
      dueDay: toDueDay(values.dueDay),
    });
    if (!result.ok) {
      const [field, message] = describeError(result.error);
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
                placeholder="Such as Rent"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="provider"
          render={({ field }) => (
            <Field label="Provider, optional">
              <Input
                aria-label="Provider"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <Field label={`Usual amount (${currency.symbol})`} error={errors.amount?.message}>
              <AmountInput
                label="Usual amount"
                currency={currency}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Field label="How often it repeats">
          <Controller
            control={control}
            name="monthsBetween"
            render={({ field }) => (
              <Choice options={REPEAT_OPTIONS} value={field.value} onChange={field.onChange} />
            )}
          />
        </Field>

        <Controller
          control={control}
          name="dueDay"
          render={({ field }) => (
            <Field label="Due day of the month" error={errors.dueDay?.message}>
              <Input
                aria-label="Due day"
                placeholder="1 to 31"
                keyboardType="number-pad"
                value={field.value}
                onChangeText={(text) => {
                  if (/^\d{0,2}$/.test(text)) field.onChange(text);
                }}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        {monthsBetween !== 1 && (
          <Field label="Next due in" error={errors.dueMonth?.message}>
            <Controller
              control={control}
              name="dueMonth"
              render={({ field }) => (
                <Choice
                  options={dueMonths.map((month) => ({
                    value: month.month,
                    label: formatMonth(month),
                    accessibilityLabel: `Next due ${formatMonth(month)}`,
                  }))}
                  value={field.value}
                  onChange={(month) => {
                    clearErrors('dueMonth');
                    field.onChange(month);
                  }}
                />
              )}
            />
          </Field>
        )}

        <Button accessible onPress={() => save()}>
          Save
        </Button>
      </YStack>
    </ScrollView>
  );
}
