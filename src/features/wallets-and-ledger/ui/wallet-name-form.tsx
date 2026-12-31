import type { Result } from '@/shared/lib/result';
import { NameForm } from '@/shared/ui/name-form';

import type { WalletChangeError } from '../application/change-wallet';
import { NAME_ERROR_MESSAGES, walletNameFieldSchema } from './wallet-name';

type WalletNameFormProps = {
  defaultName: string;
  submitLabel: string;
  onSubmit: (name: string) => Result<unknown, WalletChangeError>;
  /** Called once `onSubmit` succeeds, and when the user cancels. */
  onClose: () => void;
};

/**
 * A Wallet name with buttons to submit it or cancel. A refusal from `onSubmit` is shown under
 * the field.
 */
export function WalletNameForm({
  defaultName,
  submitLabel,
  onSubmit,
  onClose,
}: WalletNameFormProps) {
  const submit = (name: string) => {
    const result = onSubmit(name);
    if (result.ok) return null;
    if (result.error === 'InvalidName' || result.error === 'NameTaken') {
      return { message: NAME_ERROR_MESSAGES[result.error], isAboutName: true };
    }
    return { message: "The Wallet couldn't be saved.", isAboutName: false };
  };

  return (
    <NameForm
      defaultName={defaultName}
      nameSchema={walletNameFieldSchema}
      submitLabel={submitLabel}
      onSubmit={submit}
      onClose={onClose}
    />
  );
}
