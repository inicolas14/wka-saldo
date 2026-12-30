import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView } from 'react-native';
import { Button, YStack } from 'tamagui';
import { z } from 'zod';

import { Checkbox } from '@/shared/ui/checkbox';
import { Choice } from '@/shared/ui/choice';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorText, Field } from '@/shared/ui/form-field';

import type { CreateBudgetPeriodError } from '../application/create-budget-period';
import { startingSplit, type CreatableMonth } from '../domain/budget-period.rules';
import {
  SPLIT_LENGTH_MAX,
  SPLIT_LENGTH_MIN,
  SplitSchema,
  type CalendarMonth,
  type CreateBudgetPeriod,
  type SplitSettings,
} from '../domain/budget-period.schema';
import { formatMonth, monthKey } from './month';
import { SplitField, SplitLengthField, USE_SPLIT_NEXT_MONTH_LABEL } from './split-fields';

const formSchema = z.object({
  split: SplitSchema,
  /** The chosen block length. Read only when the split is every few days. */
  splitLength: z.number().nullable(),
  month: z.string(),
  useSplitNextMonth: z.boolean(),
});

const ERROR_MESSAGES: Record<CreateBudgetPeriodError, string> = {
  MonthNotAllowed: 'Only this month and next month can be created.',
  MonthExists: 'This month already has a Budget Period.',
  InvalidSplitLength: `Choose a length from ${SPLIT_LENGTH_MIN} to ${SPLIT_LENGTH_MAX} days.`,
};

type BudgetPeriodFormProps = {
  months: CreatableMonth[];
  /** The `monthKey` of the month to start on, the first of `months` when it is not among them. */
  initialMonth?: string;
  /** The split and tick the form starts with for a month. */
  startingSplitFor: (month: CalendarMonth) => SplitSettings;
  onSubmit: (input: CreateBudgetPeriod) => { ok: true } | { ok: false; error: CreateBudgetPeriodError };
  onSaved: () => void;
};

/**
 * A choice of split, then of month among those offered when the form first showed, then the "Use
 * this split next month" box, with a Save button. The split and tick start as `startingSplitFor`
 * gives them for the starting month. `onSubmit` is called with the choices; a refusal it returns
 * is shown, and `onSaved` is called otherwise.
 */
export function BudgetPeriodForm({
  months,
  initialMonth,
  startingSplitFor,
  onSubmit,
  onSaved,
}: BudgetPeriodFormProps) {
  const [offered] = useState(months);
  const [initial] = useState(
    () => offered.find((month) => monthKey(month) === initialMonth) ?? offered[0],
  );
  const [starting] = useState(() => (initial ? startingSplitFor(initial) : startingSplit(null)));
  const options = offered.map((month) => ({ value: monthKey(month), label: formatMonth(month) }));

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { ...starting, month: initial ? monthKey(initial) : '' },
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
      useSplitNextMonth: values.useSplitNextMonth,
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
        <Controller
          control={control}
          name="split"
          render={({ field }) => (
            <SplitField
              label="How do you want to budget?"
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        {split === 'EveryFewDays' && (
          <Controller
            control={control}
            name="splitLength"
            render={({ field }) => (
              <SplitLengthField
                value={field.value}
                onChange={field.onChange}
                error={errors.splitLength?.message}
              />
            )}
          />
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

        <Controller
          control={control}
          name="useSplitNextMonth"
          render={({ field }) => (
            <Checkbox
              label={USE_SPLIT_NEXT_MONTH_LABEL}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />

        {errors.root && <ErrorText message={errors.root.message} />}
        <Button accessible onPress={() => save()}>
          Save
        </Button>
      </YStack>
    </ScrollView>
  );
}
