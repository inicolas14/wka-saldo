import { findCurrency } from '@/shared/domain/currency';
import {
  absMoney,
  addMoney,
  formatMoney,
  formatSignedMoney,
  isAmountInput,
  MAX_AMOUNT,
  parseMoney,
  subtractMoney,
  toAmountText,
} from '@/shared/domain/money';
import { MoneySchema } from '@/shared/domain/money.schema';

const money = (units: number) => MoneySchema.parse(units);

const JPY = findCurrency('JPY')!;
const PHP = findCurrency('PHP')!;
const KWD = findCurrency('KWD')!;

test.each([
  ['1234', 0, 1234],
  ['0', 0, 0],
  ['2.4', 0, 2],
  ['2.5', 0, 3],
  ['.5', 0, 1],
  ['-2.5', 0, -3],
  ['-2.4', 0, -2],
  ['1234.56', 2, 123456],
  ['1234.5', 2, 123450],
  ['1234.', 2, 123400],
  ['.05', 2, 5],
  ['1.005', 2, 101],
  ['1.0049', 2, 100],
  ['-1.005', 2, -101],
  ['0.995', 2, 100],
  ['1.234', 3, 1234],
  ['1.2', 3, 1200],
  ['1.0005', 3, 1001],
  ['-1.0005', 3, -1001],
  [' 12 ', 2, 1200],
])('"%s" with %i decimals parses to %i smallest units', (text, decimals, expected) => {
  expect(parseMoney(text, decimals)).toBe(expected);
});

test.each(['', ' ', '.', '-', 'abc', '1,000', '1.2.3', '1e3', '--1'])(
  '"%s" is not an amount',
  (text) => {
    expect(parseMoney(text, 2)).toBeNull();
  },
);

test.each([
  [0, '10000000000.00', 2],
  [0, '1000000000000', 0],
  [0, '1000000000.000', 3],
])('1 trillion smallest units is the largest amount (%#)', (_, text, decimals) => {
  expect(parseMoney(text, decimals)).toBe(MAX_AMOUNT);
  expect(parseMoney(`-${text}`, decimals)).toBe(-MAX_AMOUNT);
});

test.each([
  ['10000000000.01', 2],
  ['1000000000001', 0],
  ['1000000000.001', 3],
  ['1000000000000.5', 0],
  ['99999999999999999999', 2],
])('"%s" with %i decimals is too large', (text, decimals) => {
  expect(parseMoney(text, decimals)).toBeNull();
});

test.each([
  [JPY, 0, '¥0'],
  [JPY, 1234567, '¥1,234,567'],
  [JPY, -500, '-¥500'],
  [PHP, 0, '₱0.00'],
  [PHP, 5, '₱0.05'],
  [PHP, 123456789, '₱1,234,567.89'],
  [PHP, -100000, '-₱1,000.00'],
  [KWD, 1, 'KWD 0.001'],
  [KWD, 1234567, 'KWD 1,234.567'],
  [KWD, -2500, '-KWD 2.500'],
])('formats %o amount %i as %s', (currency, units, expected) => {
  expect(formatMoney(money(units), currency)).toBe(expected);
});

test.each([
  [150050, 2, '1500.50'],
  [5, 2, '0.05'],
  [1500, 0, '1500'],
  [1500, 3, '1.500'],
])('%i with %i decimals is typed as "%s"', (units, decimals, text) => {
  expect(toAmountText(money(units), decimals)).toBe(text);
});

test('amounts add and subtract in smallest units', () => {
  expect(addMoney(money(10), money(20))).toBe(30);
  expect(subtractMoney(money(10), money(25))).toBe(-15);
});

test('the size of an amount drops its sign', () => {
  expect([absMoney(money(-15)), absMoney(money(15)), absMoney(money(0))]).toEqual([15, 15, 0]);
});

test.each([
  ['', 2, true],
  ['1', 2, true],
  ['1.', 2, true],
  ['.', 2, true],
  ['1.25', 2, true],
  ['1.255', 2, false],
  ['1.255', 3, true],
  ['1.2555', 3, false],
  ['1', 0, true],
  ['1.', 0, false],
  ['-1', 2, false],
  ['1,000', 2, false],
  ['1 000', 2, false],
  ['10000000000.00', 2, true],
  ['10000000000.01', 2, false],
])('typing "%s" with %i decimals is accepted: %s', (text, decimals, accepted) => {
  expect(isAmountInput(text, decimals)).toBe(accepted);
});

test.each([
  [PHP, 150050, '+₱1,500.50'],
  [PHP, -200, '−₱2.00'],
  [JPY, -1500, '−¥1,500'],
  [PHP, 0, '₱0.00'],
])('a signed amount reads with + or −: %#', (currency, units, expected) => {
  expect(formatSignedMoney(money(units), currency)).toBe(expected);
});
