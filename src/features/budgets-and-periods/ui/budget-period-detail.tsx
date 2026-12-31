import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import { formatTransactionDate } from '@/shared/lib/local-date';
import type { Result } from '@/shared/lib/result';
import { Checkbox } from '@/shared/ui/checkbox';
import { DetailRow } from '@/shared/ui/detail-row';
import { ErrorText } from '@/shared/ui/form-field';

import type { ChangeSplitError } from '../application/change-split';
import type { CloseBudgetPeriodError } from '../application/close-budget-period';
import type { OpenedBudgetPeriod, OpenedSubPeriod } from '../application/get-budget-period';
import type { SetUseSplitNextMonthError } from '../application/set-use-split-next-month';
import type { Split, SplitChoice } from '../domain/budget-period.schema';
import { formatDays, formatMonth } from './month';
import { formatPeriodLabel } from './period-label';
import { formatSplit } from './split';
import { SplitField, SplitLengthField, USE_SPLIT_NEXT_MONTH_LABEL } from './split-fields';

type ChangeError = ChangeSplitError | SetUseSplitNextMonthError | CloseBudgetPeriodError;

const SPLIT_LOCKED_MESSAGE =
  "The split can't be changed, because spending is recorded in one of its Sub-Periods.";

const ERROR_MESSAGES: Record<ChangeError, string> = {
  InvalidSplitLength: 'That block length is not allowed.',
  PeriodClosed: 'This Budget Period is closed.',
  SplitLocked: SPLIT_LOCKED_MESSAGE,
  PeriodNotEnded: "This month hasn't ended yet.",
  LateEntryDaysOver: 'The Late-Entry Days are over.',
};

type ChangeResult = Result<unknown, ChangeError>;

type BudgetPeriodDetailProps = {
  period: OpenedBudgetPeriod;
  onChangeSplit: (choice: SplitChoice) => ChangeResult;
  onChangeUseSplitNextMonth: (useSplitNextMonth: boolean) => ChangeResult;
  onClose: () => ChangeResult;
};

/**
 * A Budget Period's month, label, first and last day, closing date once closed, split, "Use this
 * split next month" box and Sub-Periods. The split and the box can be changed while the period is
 * open, except that a locked split is only shown, with the reason. A Close button shows when the
 * period can be closed, and asks for confirmation before calling `onClose`. A refusal returned by
 * any callback is shown.
 */
export function BudgetPeriodDetail({
  period,
  onChangeSplit,
  onChangeUseSplitNextMonth,
  onClose,
}: BudgetPeriodDetailProps) {
  const [error, setError] = useState<ChangeError | null>(null);
  const report = (result: ChangeResult) => setError(result.ok ? null : result.error);
  const confirmClose = () =>
    Alert.alert(
      `Close ${formatMonth(period)}?`,
      "You won't be able to add spending to it again.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Close', onPress: () => report(onClose()) },
      ],
      { cancelable: true },
    );

  return (
    <ScrollView>
      <YStack gap={12} p={16}>
        <YStack gap={4}>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {formatMonth(period)}
          </Text>
          <Text fontSize={14} color="color-8">
            {formatPeriodLabel(period.label)}
          </Text>
        </YStack>
        <DetailRow label="Starts" value={formatTransactionDate(period.startDate)} />
        <DetailRow label="Ends" value={formatTransactionDate(period.endDate)} />
        {period.closedOn && (
          <DetailRow label="Closed on" value={formatTransactionDate(period.closedOn)} />
        )}
        {period.isClosed ? (
          <>
            <DetailRow label="Split" value={formatSplit(period)} />
            <DetailRow
              label={USE_SPLIT_NEXT_MONTH_LABEL}
              value={period.useSplitNextMonth ? 'Yes' : 'No'}
            />
          </>
        ) : (
          <YStack gap={12}>
            {period.isSplitLocked ? (
              <YStack gap={4}>
                <DetailRow label="Split" value={formatSplit(period)} />
                <Text fontSize={14} color="color-8">
                  {SPLIT_LOCKED_MESSAGE}
                </Text>
              </YStack>
            ) : (
              <SplitControls choice={period} onChange={(choice) => report(onChangeSplit(choice))} />
            )}
            <Checkbox
              label={USE_SPLIT_NEXT_MONTH_LABEL}
              checked={period.useSplitNextMonth}
              onChange={(value) => report(onChangeUseSplitNextMonth(value))}
            />
            {period.canClose && (
              <Button accessible onPress={confirmClose}>
                Close
              </Button>
            )}
            {error && <ErrorText message={ERROR_MESSAGES[error]} />}
          </YStack>
        )}
        {period.subPeriods.length > 0 && <SubPeriodList subPeriods={period.subPeriods} />}
      </YStack>
    </ScrollView>
  );
}

/**
 * The period's split and, for every few days, its block length. Choosing a split calls
 * `onChange` at once, except every few days, which shows a hint and calls it when a length is
 * chosen.
 */
function SplitControls({
  choice,
  onChange,
}: {
  choice: SplitChoice;
  onChange: (choice: SplitChoice) => void;
}) {
  // Every few days has been chosen and is waiting for its length.
  const [choosingLength, setChoosingLength] = useState(false);
  const split = choosingLength ? 'EveryFewDays' : choice.split;

  const chooseSplit = (next: Split) => {
    setChoosingLength(next === 'EveryFewDays' && choice.split !== 'EveryFewDays');
    if (next !== 'EveryFewDays' && next !== choice.split) {
      onChange({ split: next, splitLength: null });
    }
  };

  const chooseLength = (splitLength: number) => {
    setChoosingLength(false);
    if (choice.split !== 'EveryFewDays' || splitLength !== choice.splitLength) {
      onChange({ split: 'EveryFewDays', splitLength });
    }
  };

  return (
    <>
      <SplitField label="Split" value={split} onChange={chooseSplit} />
      {split === 'EveryFewDays' && (
        <SplitLengthField value={choice.splitLength} onChange={chooseLength} />
      )}
      {choosingLength && (
        <Text accessibilityLiveRegion="polite" fontSize={14} color="color-8">
          Choose a length to apply it.
        </Text>
      )}
    </>
  );
}

/** The Sub-Periods in the order given, with today's outlined and marked "Today". */
function SubPeriodList({ subPeriods }: { subPeriods: OpenedSubPeriod[] }) {
  return (
    <YStack gap={8} mt={8}>
      <Text role="heading" fontSize={14} fontWeight="700" color="color-8">
        Sub-Periods
      </Text>
      {subPeriods.map((subPeriod) => (
        <SubPeriodRow key={subPeriod.id} subPeriod={subPeriod} />
      ))}
    </YStack>
  );
}

/** One Sub-Period's days, read out as a single item. */
function SubPeriodRow({ subPeriod }: { subPeriod: OpenedSubPeriod }) {
  const { isToday } = subPeriod;
  const days = formatDays(subPeriod);

  return (
    <XStack
      testID="sub-period"
      accessible
      accessibilityLabel={isToday ? `${days}, today` : days}
      p={12}
      rounded={12}
      bg="color-2"
      borderWidth={1}
      borderColor={isToday ? 'color' : 'color-2'}
      items="center"
      justify="space-between"
      gap={12}>
      <Text flex={1} fontSize={16} fontWeight={isToday ? '700' : '400'} color="color">
        {days}
      </Text>
      {isToday && (
        <Text fontSize={14} fontWeight="700" color="color">
          Today
        </Text>
      )}
    </XStack>
  );
}
