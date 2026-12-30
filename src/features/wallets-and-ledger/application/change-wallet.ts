import type { WalletId } from '@/shared/domain/ids';
import { err, type Result } from '@/shared/lib/result';

import { walletBalance } from '../domain/ledger.rules';
import {
  archiveWallet as applyArchive,
  renameWallet as applyRename,
  restoreWallet as applyRestore,
  type WalletError,
} from '../domain/wallet.rules';
import { WalletSchema, type RenameWallet, type Wallet } from '../domain/wallet.schema';
import type { Repositories, UnitOfWork } from './ports';

/** Why a rename or a restore is refused. */
export type WalletChangeError = 'InvalidName' | 'NameTaken' | WalletError;

/** Gives an active Wallet a new name, which no other active Wallet may have, ignoring case. */
export function renameWallet(
  unitOfWork: UnitOfWork,
  id: WalletId,
  { name }: RenameWallet,
): Result<Wallet, WalletChangeError> {
  const validName = WalletSchema.shape.name.safeParse(name);
  if (!validName.success) return err('InvalidName');

  return changeWallet<WalletChangeError>(unitOfWork, id, (wallet, { wallets }) => {
    const changed = applyRename(wallet, { name: validName.data });
    if (changed.ok && wallets.activeNameExists(validName.data, id)) return err('NameTaken');
    return changed;
  });
}

/** Archives a Wallet whose balance is exactly zero. */
export function archiveWallet(unitOfWork: UnitOfWork, id: WalletId): Result<Wallet, WalletError> {
  return changeWallet<WalletError>(unitOfWork, id, (wallet, { ledger }) =>
    applyArchive(wallet, walletBalance(wallet.walletType, ledger.totalsFor(id))),
  );
}

/**
 * Makes an Archived Wallet active again, under `newName` when given. No other active Wallet may
 * have the name it returns under, ignoring case.
 */
export function restoreWallet(
  unitOfWork: UnitOfWork,
  id: WalletId,
  newName?: RenameWallet,
): Result<Wallet, WalletChangeError> {
  const validName = newName && WalletSchema.shape.name.safeParse(newName.name);
  if (validName && !validName.success) return err('InvalidName');

  return changeWallet<WalletChangeError>(unitOfWork, id, (wallet, { wallets }) => {
    const changed = applyRestore(wallet, validName?.data);
    if (changed.ok && wallets.activeNameExists(changed.value.name)) return err('NameTaken');
    return changed;
  });
}

/**
 * Passes the Wallet with this id to `change` and saves the Wallet it returns, in one unit of
 * work. Throws when there is no such Wallet.
 */
function changeWallet<E>(
  unitOfWork: UnitOfWork,
  id: WalletId,
  change: (wallet: Wallet, repositories: Repositories) => Result<Wallet, E>,
): Result<Wallet, E> {
  return unitOfWork.run<Wallet, E>((repositories) => {
    const wallet = repositories.wallets.get(id);
    if (!wallet) throw new Error(`Wallet ${id} does not exist`);
    const changed = change(wallet, repositories);
    if (changed.ok) repositories.wallets.update(changed.value);
    return changed;
  });
}
