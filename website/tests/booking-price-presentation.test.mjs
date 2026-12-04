import test from 'node:test';
import assert from 'node:assert/strict';

import routes from '../src/data/experience-routes.json' with { type: 'json' };

import configs from '../src/data/booking-config.json' with { type: 'json' };

import {
  getExperienceStartingPrice
} from '../src/lib/booking-starting-price.ts';

import {
  getStartingPricePresentation,
  formatAdultCounts
} from '../src/lib/booking-price-presentation.ts';

import {
  getExchangeRate
} from '../src/lib/currency.ts';

const languages = ['en', 'de'];
const currencies = ['EUR', 'USD', 'GBP'];

assert.equal(Object.keys(routes).length, 16);

function expectedMoney(amount, currency, language) {

  const converted = Math.round(
    amount * getExchangeRate(currency) * 100
  ) / 100;

  return new Intl.NumberFormat(
    language === 'de' ? 'de-DE' : 'en-IE',
    {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }
  ).format(converted);
}

for (const id of Object.keys(routes)) {

  const pricing = getExperienceStartingPrice(
    configs[id]
  );

  for (const language of languages) {

    for (const currency of currencies) {

      test(`${id} | ${language} | ${currency}`, () => {

        if (id === '11911') {

          assert.equal(pricing.status, 'inquiry');
          assert.equal(pricing.startingAdultRate, null);
          assert.equal(pricing.modes.length, 0);
          return;
        }

        assert.equal(pricing.status, 'priced');
        assert.ok(pricing.modes.length > 0);

        for (const mode of pricing.modes) {

          const result = getStartingPricePresentation(
            mode,
            language,
            currency
          );

          assert.equal(result.currency, currency);
          assert.equal(result.fallback, false);
          assert.equal(result.currencyNote, null);

          assert.equal(
            result.amount,
            expectedMoney(
              mode.startingAdultRate,
              currency,
              language
            )
          );

          assert.ok(
            result.minimum.endsWith(
              expectedMoney(
                mode.minimumAdultOnlySubtotal,
                currency,
                language
              )
            )
          );

          assert.ok(result.condition.length > 0);

          if (mode.groupDependent) {

            assert.ok(
              result.condition.includes(
                formatAdultCounts(
                  mode.startingRateAdultCounts
                )
              )
            );

          } else {

            assert.ok(
              result.condition.includes(
                String(mode.minimumAdults)
              )
            );
          }

          if (mode.soloAdultPrice === null) {

            assert.equal(result.solo, null);

          } else {

            assert.ok(
              result.solo.endsWith(
                expectedMoney(
                  mode.soloAdultPrice,
                  currency,
                  language
                )
              )
            );
          }

          if (language === 'de') {

            assert.ok(
              result.minimum.startsWith('Mindestpreis')
            );

            assert.ok(
              result.condition.startsWith('Preis bei') ||
              result.condition.startsWith('Mindestens')
            );

          } else {

            assert.ok(
              result.minimum.startsWith('Minimum')
            );

            assert.ok(
              result.condition.startsWith('Rate for') ||
              result.condition.startsWith('Minimum')
            );
          }
        }
      });
    }
  }
}

test('Consecutive adult counts form a range', () => {
  assert.equal(formatAdultCounts([6, 7, 8]), '6–8');
});

test('Non-consecutive counts remain separate', () => {
  assert.equal(formatAdultCounts([2, 4, 6]), '2, 4, 6');
});

test('Single adult count remains singular', () => {
  assert.equal(formatAdultCounts([1]), '1');
});

test('Empty adult counts are handled', () => {
  assert.equal(formatAdultCounts([]), '');
});

for (const language of languages) {

  test(`${language}: unsupported currency fallback`, () => {

    const pricing = getExperienceStartingPrice(
      configs['3072']
    );

    const result = getStartingPricePresentation(
      pricing.modes[0],
      language,
      'XYZ'
    );

    assert.equal(result.currency, 'EUR');
    assert.equal(result.fallback, true);

    assert.equal(
      result.currencyNote,
      language === 'de'
        ? 'Originalwährung wird angezeigt.'
        : 'Original currency shown.'
    );
  });
}

const validPricingFixture =
  getExperienceStartingPrice(configs['3072']).modes[0];

const malformedPricingCases = [
  ['Invalid booking mode', { mode: 'unknown' }],
  ['Invalid base currency', { currency: 'USD' }],
  ['Negative starting price', { startingAdultRate: -1 }],
  ['NaN starting price', { startingAdultRate: NaN }],
  ['Infinite starting price', { startingAdultRate: Infinity }],
  ['Unsafe starting price', { startingAdultRate: Number.MAX_VALUE }],
  ['Fractional cent price', { startingAdultRate: 99.001 }],
  ['String starting price', { startingAdultRate: '99' }],
  ['Missing starting price', { startingAdultRate: undefined }],
  ['Negative minimum subtotal', { minimumAdultOnlySubtotal: -1 }],
  ['Invalid minimum subtotal', { minimumAdultOnlySubtotal: NaN }],
  ['Zero minimum adults', { minimumAdults: 0 }],
  ['Fractional minimum adults', { minimumAdults: 1.5 }],
  ['Excessive maximum adults', { maximumAdults: 1001 }],
  ['Reversed participant limits', { minimumAdults: 9, maximumAdults: 8 }],
  ['Invalid minimum subtotal group', { minimumSubtotalAdults: 0 }],
  ['Invalid group-dependent flag', { groupDependent: 'true' }],
  ['Missing adult count array', { startingRateAdultCounts: null }],
  ['Empty adult count array', { startingRateAdultCounts: [] }],
  ['Duplicate adult counts', { startingRateAdultCounts: [6, 6, 8] }],
  ['Unsorted adult counts', { startingRateAdultCounts: [8, 6, 7] }],
  ['Adult count exceeds capacity', { startingRateAdultCounts: [9] }],
  ['Invalid required adult count', { adultsRequiredForStartingRate: 99 }],
  ['Negative solo price', { soloAdultPrice: -1 }],
  ['Invalid solo price', { soloAdultPrice: NaN }],
  ['Missing solo price', { soloAdultPrice: undefined }]
];

for (const [name, overrides] of malformedPricingCases) {

  test(`Malformed pricing rejected: ${name}`, () => {

    const malformed = {
      ...structuredClone(validPricingFixture),
      ...overrides
    };

    assert.throws(
      () => getStartingPricePresentation(
        malformed,
        'en',
        'EUR'
      ),
      /Invalid starting-price data/
    );
  });
}

test('Null pricing data is rejected', () => {

  assert.throws(
    () => getStartingPricePresentation(
      null,
      'en',
      'EUR'
    ),
    /Invalid starting-price data/
  );
});

test('Valid pricing remains unchanged after presentation', () => {

  const pricing = structuredClone(validPricingFixture);
  const original = structuredClone(pricing);

  for (const language of ['en', 'de']) {
    for (const currency of ['EUR', 'USD', 'GBP']) {
      getStartingPricePresentation(
        pricing,
        language,
        currency
      );
    }
  }

  assert.deepEqual(pricing, original);
});
