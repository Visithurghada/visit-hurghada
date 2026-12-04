import test from 'node:test';
import assert from 'node:assert/strict';

import settings from '../src/data/platform-settings.json' with { type: 'json' };
import configs from '../src/data/booking-config.json' with { type: 'json' };

import {
  getExchangeRate,
  convertPrice,
  formatPrice
} from '../src/lib/currency.ts';

import {
  getExperienceStartingPrice
} from '../src/lib/booking-starting-price.ts';

import {
  getStartingPricePresentation
} from '../src/lib/booking-price-presentation.ts';

import {
  buildPriceBreakdown
} from '../src/lib/booking-price-breakdown.ts';

const pricing =
  getExperienceStartingPrice(configs['3072']).modes[0];

const invalidRates = [
  ['Zero', 0],
  ['Negative', -1],
  ['NaN', NaN],
  ['Infinity', Infinity],
  ['Negative infinity', -Infinity],
  ['Numeric string', '1.25'],
  ['Null', null],
  ['Undefined', undefined]
];

for (const code of ['USD', 'GBP']) {

  for (const [label, rate] of invalidRates) {

    test(`${code}: ${label} provider rate`, () => {

      const entry = settings.currency.supported.find(
        item => item.code === code
      );

      const originalRate = entry.exchangeRate;
      const originalOverrides =
        settings.currency.manualOverrides;

      try {

        settings.currency.manualOverrides = {};
        entry.exchangeRate = rate;

        assert.equal(getExchangeRate(code), null);

        assert.deepEqual(convertPrice(269, code), {
          amount: 269,
          currency: 'EUR',
          exchangeRate: 1,
          fallback: true
        });

        for (const language of ['en', 'de']) {

          const presentation =
            getStartingPricePresentation(
              pricing,
              language,
              code
            );

          assert.equal(presentation.currency, 'EUR');
          assert.equal(presentation.fallback, true);

          assert.equal(
            presentation.amount,
            formatPrice(
              pricing.startingAdultRate,
              'EUR',
              language
            )
          );

          assert.ok(presentation.currencyNote);
        }

        const breakdown = buildPriceBreakdown(
          [{
            category: 'adults',
            count: 1,
            unitPrice: 269
          }],
          269,
          code
        );

        assert.equal(breakdown.currency, 'EUR');
        assert.equal(breakdown.fallback, true);
        assert.equal(breakdown.total, 269);

      } finally {

        entry.exchangeRate = originalRate;

        settings.currency.manualOverrides =
          originalOverrides;
      }
    });
  }

  test(`${code}: invalid manual override`, () => {

    const original =
      settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [code]: -1
      };

      assert.equal(getExchangeRate(code), null);
      assert.equal(convertPrice(269, code).fallback, true);

    } finally {

      settings.currency.manualOverrides = original;
    }
  });

  test(`${code}: valid manual override`, () => {

    const original =
      settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [code]: 1.25
      };

      assert.equal(getExchangeRate(code), 1.25);
      assert.equal(convertPrice(100, code).amount, 125);
      assert.equal(convertPrice(100, code).fallback, false);

    } finally {

      settings.currency.manualOverrides = original;
    }
  });
}

test('EUR remains unaffected by foreign currency failures', () => {

  const original =
    settings.currency.manualOverrides;

  try {

    settings.currency.manualOverrides = {
      EUR: -1,
      USD: NaN,
      GBP: Infinity
    };

    assert.equal(getExchangeRate('EUR'), 1);
    assert.equal(convertPrice(269, 'EUR').amount, 269);
    assert.equal(convertPrice(269, 'EUR').fallback, false);

  } finally {

    settings.currency.manualOverrides = original;
  }
});
