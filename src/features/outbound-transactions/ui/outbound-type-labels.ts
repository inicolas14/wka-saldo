import type { OutboundType } from '../domain/outbound.schema';

export const OUTBOUND_TYPE_LABELS: Record<OutboundType, string> = {
  Fixed: 'Fixed',
  Variable: 'Variable',
  Discretionary: 'Discretionary',
  Financial: 'Financial Out',
};
