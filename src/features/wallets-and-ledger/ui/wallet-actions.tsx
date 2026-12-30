import { useState } from 'react';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Result } from '@/shared/lib/result';
import { ErrorText } from '@/shared/ui/form-field';

import type { WalletChangeError } from '../application/change-wallet';
import type { WalletError } from '../domain/wallet.rules';
import type { Wallet } from '../domain/wallet.schema';
import { WalletNameForm } from './wallet-name-form';

type WalletActionsProps = {
  wallet: Wallet;
  onRename: (name: string) => Result<unknown, WalletChangeError>;
  onArchive: () => Result<unknown, WalletError>;
  /** Restores under `name` when given, otherwise under the Wallet's own name. */
  onRestore: (name?: string) => Result<unknown, WalletChangeError>;
};

/** Rename and Archive for an active Wallet, or Restore for an Archived one. */
export function WalletActions({ wallet, onRename, onArchive, onRestore }: WalletActionsProps) {
  return wallet.isActive ? (
    <ActiveWalletActions wallet={wallet} onRename={onRename} onArchive={onArchive} />
  ) : (
    <ArchivedWalletActions wallet={wallet} onRestore={onRestore} />
  );
}

function ActiveWalletActions({
  wallet,
  onRename,
  onArchive,
}: Pick<WalletActionsProps, 'wallet' | 'onRename' | 'onArchive'>) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isRenaming) {
    return (
      <WalletNameForm
        defaultName={wallet.name}
        submitLabel="Save"
        onSubmit={onRename}
        onClose={() => setIsRenaming(false)}
      />
    );
  }

  const archive = () => {
    const result = onArchive();
    if (result.ok) return;
    if (result.error !== 'HasBalance') {
      setError("The Wallet couldn't be archived.");
      return;
    }
    const instruction =
      wallet.walletType === 'CreditCard' ? 'Settle the card first.' : 'Move the money out first.';
    setError(`${instruction} Only a Wallet with a zero balance can be archived.`);
  };

  return (
    <YStack gap={8}>
      <XStack gap={8}>
        <Button
          accessible
          flex={1}
          onPress={() => {
            setError(null);
            setIsRenaming(true);
          }}>
          Rename
        </Button>
        <Button accessible flex={1} onPress={archive}>
          Archive
        </Button>
      </XStack>
      {error && <ErrorText message={error} />}
    </YStack>
  );
}

function ArchivedWalletActions({
  wallet,
  onRestore,
}: Pick<WalletActionsProps, 'wallet' | 'onRestore'>) {
  const [needsName, setNeedsName] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (needsName) {
    return (
      <YStack gap={12}>
        <Text fontSize={14} color="color">
          {`An active Wallet is already named ${wallet.name}. Enter a new name to restore this one.`}
        </Text>
        <WalletNameForm
          defaultName={wallet.name}
          submitLabel="Restore"
          onSubmit={onRestore}
          onClose={() => setNeedsName(false)}
        />
      </YStack>
    );
  }

  const restore = () => {
    const result = onRestore();
    if (result.ok) return;
    if (result.error === 'NameTaken') {
      setNeedsName(true);
      return;
    }
    setError("The Wallet couldn't be restored.");
  };

  return (
    <YStack gap={8}>
      <Button accessible onPress={restore}>
        Restore
      </Button>
      {error && <ErrorText message={error} />}
    </YStack>
  );
}
