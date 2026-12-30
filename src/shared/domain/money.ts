import type { Currency } from './currency';
import { MoneySchema, ZERO_MONEY, type Money } from './money.schema';

/** The largest single amount, in the currency's smallest unit. */
export const MAX_AMOUNT: Money = MoneySchema.parse(1_000_000_000_000);

const AMOUNT_PATTERN = /^(-?)(\d*)(?:\.(\d*))?$/;

/**
 * The amount in smallest units for text such as "1234.56", with halves beyond the currency's
 * decimals rounded away from zero. Null when the text is not an amount or is above `MAX_AMOUNT`.
 */
export function parseMoney(text: string, decimals: number): Money | null {
  const match = AMOUNT_PATTERN.exec(text.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  if (whole === '' && fraction === '') return null;

  const kept = fraction.slice(0, decimals).padEnd(decimals, '0');
  const roundsUp = fraction.charAt(decimals) >= '5';
  const units = Number(whole + kept) + (roundsUp ? 1 : 0);
  if (units > MAX_AMOUNT) return null;

  return MoneySchema.parse(sign && units !== 0 ? -units : units);
}

/**
 * Whether an amount field may hold this text while it is being typed: unsigned digits, with no
 * more decimals than the currency has and no more than `MAX_AMOUNT`.
 */
export function isAmountInput(text: string, decimals: number): boolean {
  const pattern = decimals === 0 ? /^\d*$/ : new RegExp(`^\\d*(\\.\\d{0,${decimals}})?$`);
  if (!pattern.test(text)) return false;
  return text === '' || text === '.' || parseMoney(text, decimals) !== null;
}

/** The amount with the currency's symbol and decimals, such as "₱1,234.56". */
export function formatMoney(amount: Money, currency: Currency): string {
  const { code, symbol, decimals } = currency;
  const digits = String(Math.abs(amount)).padStart(decimals + 1, '0');
  const whole = digits.slice(0, digits.length - decimals).replace(/\B(?=(\d{3})+$)/g, ',');
  const fraction = decimals === 0 ? '' : `.${digits.slice(-decimals)}`;
  const prefix = symbol === code ? `${symbol} ` : symbol;
  return `${amount < 0 ? '-' : ''}${prefix}${whole}${fraction}`;
}

/** The amount led by + when it is above zero and − when it is below, such as "−₱20.00". */
export function formatSignedMoney(amount: Money, currency: Currency): string {
  if (amount === ZERO_MONEY) return formatMoney(amount, currency);
  return `${amount < 0 ? '−' : '+'}${formatMoney(absMoney(amount), currency)}`;
}

export function addMoney(first: Money, second: Money): Money {
  return MoneySchema.parse(first + second);
}

export function subtractMoney(first: Money, second: Money): Money {
  return MoneySchema.parse(first - second);
}

/** The amount with its sign reversed. */
export function negateMoney(amount: Money): Money {
  return subtractMoney(ZERO_MONEY, amount);
}

/** The amount without its sign. */
export function absMoney(amount: Money): Money {
  return amount < 0 ? negateMoney(amount) : amount;
}
