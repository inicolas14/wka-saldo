import { Button, Text, YStack } from 'tamagui';

import { containsDate } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type { PeriodDates } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { formatMonth, formatShortDays } from '@/features/budgets-and-periods/ui/month';
import type { SubPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toLocalMidnight } from '@/shared/lib/local-date';
import { Choice } from '@/shared/ui/choice';
import { Field, WarningText } from '@/shared/ui/form-field';

import {
  findTag,
  taggedDates,
  tagWithin,
  type PeriodTag,
  type TaggablePeriod,
} from '../domain/tagging.rules';

/** The days of the month from the first to the last, such as "8–14". */
function dayNumbers({ startDate, endDate }: PeriodDates): string {
  const first = toLocalMidnight(startDate).getDate();
  const last = toLocalMidnight(endDate).getDate();
  return first === last ? String(first) : `${first}–${last}`;
}

type PeriodFieldProps = {
  /** The Budget Periods spending can be counted against. */
  periods: TaggablePeriod[];
  /** What is chosen, or null when nothing is. */
  tag: PeriodTag | null;
  /** The date of the transaction. */
  date: TransactionDate;
  error?: string;
  onChange: (tag: PeriodTag) => void;
  onCreatePeriod: () => void;
};

/**
 * A choice of Budget Period and, when the chosen one is split, of the whole month or one of its
 * Sub-Periods. Choosing another Budget Period calls `onChange` with its Sub-Period containing
 * `date`, or with the whole month when none does, and choosing the chosen one calls it with `tag`.
 * A warning shows while `date` is outside what is chosen.
 * With no Budget Period to choose, `onCreatePeriod` is offered instead.
 */
export function PeriodField({
  periods,
  tag,
  date,
  error,
  onChange,
  onCreatePeriod,
}: PeriodFieldProps) {
  const tagged = tag === null ? null : findTag(periods, tag);
  const outside = tagged && !containsDate(taggedDates(tagged), date);

  return (
    <YStack gap={12}>
      <Field label="Budget Period" error={error}>
        {periods.length === 0 ? (
          <YStack gap={8}>
            <Text fontSize={16} color="color">
              Spending is counted against a Budget Period, and none is open. Create one to save this.
            </Text>
            <Button accessible onPress={onCreatePeriod}>
              Create a Budget Period
            </Button>
          </YStack>
        ) : (
          <Choice
            options={periods.map((period) => ({
              value: period.id,
              label: formatMonth(period),
              accessibilityLabel: `Budget Period ${formatMonth(period)}`,
            }))}
            value={tagged?.period.id ?? null}
            onChange={(id) => {
              if (tag !== null && id === tagged?.period.id) return onChange(tag);
              const period = periods.find((candidate) => candidate.id === id);
              if (period) onChange(tagWithin(period, date));
            }}
          />
        )}
      </Field>
      {tagged && tagged.period.subPeriods.length > 0 && (
        <Field label="Sub-Period">
          <Choice<SubPeriodId | 'Whole'>
            options={[
              { value: 'Whole', label: 'Whole month' },
              ...tagged.period.subPeriods.map((subPeriod) => ({
                value: subPeriod.id,
                label: dayNumbers(subPeriod),
                accessibilityLabel: `Sub-Period ${formatShortDays(subPeriod)}`,
              })),
            ]}
            value={tagged.subPeriod?.id ?? 'Whole'}
            onChange={(value) =>
              onChange(
                value === 'Whole'
                  ? { budgetPeriodId: tagged.period.id }
                  : { subPeriodId: value },
              )
            }
          />
        </Field>
      )}
      {outside && (
        <WarningText
          message={`This date is outside ${
            tagged.subPeriod ? formatShortDays(tagged.subPeriod) : formatMonth(tagged.period)
          }. You can still save it there.`}
        />
      )}
    </YStack>
  );
}
