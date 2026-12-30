import { findCurrency, searchCurrencies } from '@/shared/domain/currency';

const codes = (query: string) => searchCurrencies(query).map((currency) => currency.code);

test('currencies are searched by code or name, ignoring case and accents', () => {
  expect(codes('php')).toEqual(['PHP']);
  expect(codes('  Yen ')).toEqual(['JPY']);
  expect(codes('bolivar')).toEqual(['VED', 'VES']);
  expect(codes('peso')).toEqual(
    expect.arrayContaining(['ARS', 'CLP', 'COP', 'MXN', 'PHP', 'UYU']),
  );
  expect(codes('no such money')).toEqual([]);
});

test('an empty search lists every currency', () => {
  expect(codes('')).toEqual(expect.arrayContaining(['EUR', 'JPY', 'KWD', 'PHP', 'USD']));
  expect(codes('').length).toBeGreaterThan(150);
});

test.each([
  ['USD', '$', 2],
  ['JPY', '¥', 0],
  ['KWD', 'KWD', 3],
])('%s has the symbol %s and %i decimals', (code, symbol, decimals) => {
  expect(findCurrency(code)).toMatchObject({ symbol, decimals });
});
