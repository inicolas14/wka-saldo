import { Choice } from '@/shared/ui/choice';
import { Field } from '@/shared/ui/form-field';

import {
  SPLIT_LENGTH_MAX,
  SPLIT_LENGTH_MIN,
  SplitSchema,
  type Split,
} from '../domain/budget-period.schema';
import { SPLIT_LABELS } from './split';

export const USE_SPLIT_NEXT_MONTH_LABEL = 'Use this split next month';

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

type SplitFieldProps = {
  label: string;
  value: Split;
  onChange: (split: Split) => void;
};

/** A choice of split under its label. */
export function SplitField({ label, value, onChange }: SplitFieldProps) {
  return (
    <Field label={label}>
      <Choice options={SPLIT_OPTIONS} value={value} onChange={onChange} />
    </Field>
  );
}

type SplitLengthFieldProps = {
  value: number | null;
  onChange: (splitLength: number) => void;
  error?: string;
};

/** A choice of the days in each block of an every-few-days split. */
export function SplitLengthField({ value, onChange, error }: SplitLengthFieldProps) {
  return (
    <Field label="Days in each block" error={error}>
      <Choice options={LENGTH_OPTIONS} value={value} onChange={onChange} />
    </Field>
  );
}
