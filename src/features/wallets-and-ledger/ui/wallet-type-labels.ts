import type { WalletType } from '../domain/wallet.schema';

/** How each Wallet type is named: `one` for a single Wallet, `many` for a group of them. */
export const WALLET_TYPE_LABELS: Record<WalletType, { one: string; many: string }> = {
  Cash: { one: 'Cash', many: 'Cash' },
  BankAccount: { one: 'Bank account', many: 'Bank accounts' },
  EWallet: { one: 'E-wallet', many: 'E-wallets' },
  Other: { one: 'Other', many: 'Other' },
  CreditCard: { one: 'Credit card', many: 'Credit cards' },
};
