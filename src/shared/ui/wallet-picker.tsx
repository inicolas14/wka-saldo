import { Text } from 'tamagui';
import { z } from 'zod';

import type { WalletId } from '@/shared/domain/ids';

import { Choice } from './choice';
import { Field } from './form-field';

export const CHOOSE_WALLET_MESSAGE = 'Choose a Wallet.';

/** A form field holding the picker's value, which fails while no Wallet is chosen. */
export const ChosenWalletSchema = z
  .custom<WalletId | null>()
  .refine((id): id is WalletId => id !== null, CHOOSE_WALLET_MESSAGE);

type WalletPickerProps = {
  label: string;
  wallets: { id: WalletId; name: string }[];
  value: WalletId | null;
  onChange: (id: WalletId) => void;
  /** A Wallet that is listed but can't be chosen. */
  unavailableId?: WalletId | null;
  error?: string;
};

/** A labelled choice of one Wallet. Each option is read out as the label and the Wallet's name. */
export function WalletPicker({
  label,
  wallets,
  value,
  onChange,
  unavailableId,
  error,
}: WalletPickerProps) {
  return (
    <Field label={label} error={error}>
      {wallets.length === 0 ? (
        <Text fontSize={14} color="color">
          No Wallets to choose from.
        </Text>
      ) : (
        <Choice
          options={wallets.map(({ id, name }) => ({
            value: id,
            label: name,
            accessibilityLabel: `${label} ${name}`,
            disabled: id === unavailableId,
          }))}
          value={value}
          onChange={onChange}
        />
      )}
    </Field>
  );
}
