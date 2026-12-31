import type { Href } from 'expo-router';

import type { SpendingRef } from '../domain/outbound.schema';

/** The screen that shows everything recorded about this transaction or Debt Payment. */
export function spendingHref({ type, id }: SpendingRef): Href {
  return type === 'DebtPayment'
    ? { pathname: '/debt-payment/[id]', params: { id } }
    : { pathname: '/transaction/[id]', params: { id } };
}
