import type { OutboundId } from '@/shared/domain/ids';

import type { OutboundDetails, Repositories } from './ports';

/** Everything recorded about the transaction with this id, or null when there is none. */
export function getOutbound({ outbound }: Repositories, id: OutboundId): OutboundDetails | null {
  return outbound.get(id);
}
