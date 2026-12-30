import NativeDatePicker from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Button } from 'tamagui';

import type { TransactionDate } from '@/shared/domain/transaction-date';
import {
  formatTransactionDate,
  toLocalMidnight,
  toTransactionDate,
} from '@/shared/lib/local-date';

type DateChoiceProps = {
  /** What the date is, read out ahead of it. */
  label: string;
  value: TransactionDate;
  onChange: (value: TransactionDate) => void;
};

/** A button showing the date, which opens a calendar that goes no later than today. */
export function DateChoice({ label, value, onChange }: DateChoiceProps) {
  // The instant the calendar was opened, or null while it is closed.
  const [openedAt, setOpenedAt] = useState<Date | null>(null);
  const close = () => setOpenedAt(null);
  const shown = formatTransactionDate(value);

  return (
    <>
      <Button accessible aria-label={`${label}, ${shown}`} onPress={() => setOpenedAt(new Date())}>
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
