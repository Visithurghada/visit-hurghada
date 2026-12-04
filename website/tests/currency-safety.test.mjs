import test from 'node:test';
import assert from 'node:assert/strict';

import {
  convertPrice,
  formatPrice,
  getExchangeRate,
  getSupportedCurrencies
} from '../src/lib/currency.ts';

test('EUR remains the base currency', () => {
  assert.equal(getExchangeRate('EUR'), 1);
});

test('All three supported currencies are enabled', () => {
  assert.deepEqual(
    getSupportedCurrencies().map(item => item.code).sort(),
    ['EUR', 'GBP', 'USD']
  );
});

for (const currency of ['EUR', 'USD', 'GBP']) {

  test(`${currency}: valid conversion`, () => {
    const result = convertPrice(100, currency);

    assert.equal(result.currency, currency);
    assert.equal(result.fallback, false);

    assert.equal(
      result.amount,
      Math.round(
        100 * getExchangeRate(currency) * 100
      ) / 100
    );
  });

  test(`${currency}: zero remains zero`, () => {
    assert.equal(
      convertPrice(0, currency).amount,
      0
    );
  });

  for (const language of ['en', 'de']) {

    test(`${language}/${currency}: localized formatting`, () => {

      const amount = convertPrice(
        1234.56,
        currency
      ).amount;

      const expected = new Intl.NumberFormat(
        language === 'de' ? 'de-DE' : 'en-IE',
        {
          style: 'currency',
          currency,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }
      ).format(amount);

      assert.equal(
        formatPrice(amount, currency, language),
        expected
      );
    });
  }
}

for (const amount of [
  -1,
  NaN,
  Infinity,
  -Infinity,
  Number.MAX_VALUE,
  Number.MAX_SAFE_INTEGER
]) {

  test(`Unsafe amount rejected: ${amount}`, () => {
    assert.throws(() => convertPrice(amount, 'EUR'));
  });
}

test('Converted amount exceeding safe limits is rejected', () => {

  const rate = getExchangeRate('USD');

  assert.ok(rate > 1);

  const amount = Math.floor(
    Number.MAX_SAFE_INTEGER / 100
  );

  assert.throws(
    () => convertPrice(amount, 'USD')
  );
});

for (const currency of [
  'XYZ',
  '',
  'usd',
  '__proto__'
]) {

  test(`Unsupported currency fallback: ${currency}`, () => {

    const result = convertPrice(100, currency);

    assert.equal(result.currency, 'EUR');
    assert.equal(result.amount, 100);
    assert.equal(result.fallback, true);
    assert.equal(result.exchangeRate, 1);
  });
}
