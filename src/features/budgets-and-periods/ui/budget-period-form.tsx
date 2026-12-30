import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView } from 'react-native';
import { Button, YStack } from 'tamagui';
import { z } from 'zod';

import { Choice } from '@/shared/ui/choice';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorText, Field } from '@/shared/ui/form-field';

import type { CreateBudgetPeriodError } from '../application/create-budget-period';
import type { CreatableMonth } from '../domain/budget-period.rules';
import {
  SPLIT_LENGTH_MAX,
  SPLIT_LENGTH_MIN,
  SplitSchema,
  type CreateBudgetPeriod,
} from '../domain/budget-period.schema';
import { formatMonth, monthKey } from './month';
import { SPLIT_LABELS } from './split';

const formSchema = z.object({
  split: SplitSchema,
  /** The chosen block length. Read only when the split is every few days. */
  splitLength: z.number().nullable(),
  month: z.string(),
});

const SPLIT_OPTIONS = SplitSchema.options.map((split) => ({
  value: split,
  label: SPLIT_LABELS[split],
}));

const LENGTH_OPTIONS = Array.from(
  { length: SPLIT_LENGTH_MAX - SPLIT_LENGTH_MIN + 1 },
  (_, index) => {
    const days = SPLIT_LENGTH_MIN + index;
    return { value: days, label: String(days), accessibilityLabel: `${days} days` };
  },
);

const ERROR_MESSAGES: Record<CreateBudgetPeriodError, string> = {
  MonthNotAllowed: 'Only this month and next month can be created.',
  MonthExists: 'This month already has a Budget Period.',
  InvalidSplitLength: `Choose a length from ${SPLIT_LENGTH_MIN} to ${SPLIT_LENGTH_MAX} days.`,
};

type BudgetPeriodFormProps = {
  months: CreatableMonth[];
  /** The `monthKey` of the month to start on, the first of `months` when it is not among them. */
  initialMonth?: string;
  onSubmit: (input: CreateBudgetPeriod) => { ok: true } | { ok: false; error: CreateBudgetPeriodError };
  onSaved: () => void;
};

/**
 * A choice of split, then of month among those offered when the form first showed, with a Save
 * button. `onSubmit` is called with the choices; a refusal it returns is shown, and `onSaved` is
 * called otherwise.
 */
export function BudgetPeriodForm({
  months,
  initialMonth,
  onSubmit,
  onSaved,
}: BudgetPeriodFormProps) {
  const [offered] = useState(months);
  const options = offered.map((month) => ({ value: monthKey(month), label: formatMonth(month) }));

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      split: 'Whole',
      splitLength: null,
      month:
        options.find((option) => option.value === initialMonth)?.value ?? options[0]?.value ?? '',
    },
  });

  const split = useWatch({ control, name: 'split' });

  if (offered.length === 0) {
    return <EmptyState message="This month and next month already have a Budget Period." />;
  }

  const save = handleSubmit((values) => {
    const chosen = offered.find((month) => monthKey(month) === values.month);
    if (!chosen) return;

    const result = onSubmit({
      month: chosen.month,
      year: chosen.year,
      split: values.split,
      splitLength: values.split === 'EveryFewDays' ? values.splitLength : null,
    });
    if (result.ok) {
      onSaved();
      return;
    }
    const field = result.error === 'InvalidSplitLength' ? 'splitLength' : 'root';
    setError(field, { message: ERROR_MESSAGES[result.error] });
  });

  return (
    <ScrollView>
      <YStack gap={20} p={16}>
        <Field label="How do you want to budget?">
          <Controller
            control={control}
            name="split"
            render={({ field }) => (
              <Choice options={SPLIT_OPTIONS} value={field.value} onChange={field.onChange} />
            )}
          />
        </Field>

        {split === 'EveryFewDays' && (
          <Field label="Days in each block" error={errors.splitLength?.message}>
            <Controller
              control={control}
              name="splitLength"
              render={({ field }) => (
                <Choice options={LENGTH_OPTIONS} value={field.value} onChange={field.onChange} />
              )}
            />
          </Field>
        )}

        <Field label="Month">
          <Controller
            control={control}
            name="month"
            render={({ field }) => (
              <Choice options={options} value={field.value} onChange={field.onChange} />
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
