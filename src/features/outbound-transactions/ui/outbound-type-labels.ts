import type { SpendingType } from '../domain/outbound.schema';

export const OUTBOUND_TYPE_LABELS: Record<SpendingType, string> = {
  Fixed: 'Fixed',
  Variable: 'Variable',
  Discretionary: 'Discretionary',
  Financial: 'Financial Out',
  DebtPayment: 'Debt Payment',
};

const DESCRIPTIONS: Record<SpendingType, string> = {
  Fixed: 'A Bill you pay regularly, such as rent, electricity or a subscription.',
  Variable: 'A regular part of life, such as groceries, transport or usual meals.',
  Discretionary: 'An occasional want, such as shopping, leisure or entertainment.',
  Financial: 'Money put into savings or investments kept outside Saldo.',
  DebtPayment: 'A payment towards a Loan.',
};

/** The types a transaction can be recorded as, in the order they are offered. */
export const RECORDABLE_TYPES = (Object.keys(DESCRIPTIONS) as SpendingType[]).map((type) => ({
  type,
  label: OUTBOUND_TYPE_LABELS[type],
  description: DESCRIPTIONS[type],
}));
