import { z } from 'zod';

import { WALLET_NAME_MAX_LENGTH } from '../domain/wallet.schema';

export const walletNameFieldSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name.')
  .max(WALLET_NAME_MAX_LENGTH, `Use ${WALLET_NAME_MAX_LENGTH} characters or fewer.`);

/** The messages for a Wallet refused because of its name. */
export const NAME_ERROR_MESSAGES = {
  InvalidName: `Use a name of 1 to ${WALLET_NAME_MAX_LENGTH} characters.`,
  NameTaken: 'An active Wallet already has this name.',
};
