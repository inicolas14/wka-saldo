import { CURRENCIES } from './currency-list';

export type Currency = {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
};

/** The currency with this ISO 4217 code, or undefined when the list has none. */
export function findCurrency(code: string | null | undefined): Currency | undefined {
  return CURRENCIES.find((currency) => currency.code === code);
}

const foldForSearch = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** The currencies whose code or name contains the query, ignoring case and accents. */
export function searchCurrencies(query: string): readonly Currency[] {
  const needle = foldForSearch(query.trim());
  return CURRENCIES.filter(
    ({ code, name }) => foldForSearch(code).includes(needle) || foldForSearch(name).includes(needle),
  );
}
