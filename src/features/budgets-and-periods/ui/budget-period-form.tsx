import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView } from 'react-native';
import { Button, YStack } from 'tamagui';
import { z } from 'zod';

import { Choice } from '@/shared/ui/choice';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorText, Field } from '@/shared/ui/form-field';

import type { CreateBudgetPeriodError } from '../application/create-budget-period';
import type { CreatableMonth } from '../domain/budget-period.rules';
import type { CalendarMonth } from '../domain/budget-period.schema';
import { formatMonth, monthKey } from './month';

const formSchema = z.object({ month: z.string() });

const ERROR_MESSAGES: Record<CreateBudgetPeriodError, string> = {
  MonthNotAllowed: 'Only this month and next month can be created.',
  MonthExists: 'This month already has a Budget Period.',
};

type BudgetPeriodFormProps = {
  months: CreatableMonth[];
  /** The `monthKey` of the month to start on, the first of `months` when it is not among them. */
  initialMonth?: string;
  onSubmit: (month: CalendarMonth) => { ok: true } | { ok: false; error: CreateBudgetPeriodError };
  onSaved: () => void;
};

/**
 * A choice among the months offered when the form first showed, with a Save button. `onSubmit` is
 * called with the chosen month; a refusal it returns is shown, and `onSaved` is called otherwise.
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
      month:
        options.find((option) => option.value === initialMonth)?.value ?? options[0]?.value ?? '',
    },
  });

  if (offered.length === 0) {
    return <EmptyState message="This month and next month already have a Budget Period." />;
  }

  const save = handleSubmit((values) => {
    const chosen = offered.find((month) => monthKey(month) === values.month);
    if (!chosen) return;

    const result = onSubmit({ month: chosen.month, year: chosen.year });
    if (result.ok) {
      onSaved();
      return;
    }
    setError('root', { message: ERROR_MESSAGES[result.error] });
  });

  return (
    <ScrollView>
      <YStack gap={20} p={16}>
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
