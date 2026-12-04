import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildPriceBreakdown
} from '../src/lib/booking-price-breakdown.ts';

import {
  calculatePrice
} from '../src/lib/booking-pricing.ts';

import {
  convertPrice
} from '../src/lib/currency.ts';

import {
  getMinimumAdults
} from '../src/lib/booking-participants.ts';

const configs = JSON.parse(
  readFileSync(
    'src/data/booking-config.json',
    'utf8'
  )
);

const currencies = ['EUR', 'USD', 'GBP'];

for (const [id, config] of Object.entries(configs)) {
  for (const mode of ['private', 'shared']) {
    if (!config[mode].enabled) continue;

    for (const currency of currencies) {
      test(`${id}: ${mode} ${currency} reconciliation`, () => {
        let checked = 0;

        const maximum = config[mode].maximumGuests;

        for (
          let adults = getMinimumAdults(config);
          adults <= maximum;
          adults++
        ) {
          for (
            let children = 0;
            children <= maximum - adults;
            children++
          ) {
            for (
              let infants = 0;
              infants <= maximum - adults - children;
              infants++
            ) {
              const participants = {
                adults,
                children,
                infants
              };

              const price = calculatePrice(
                config,
                mode,
                participants
              );

              if (!price.valid) continue;

              const result = buildPriceBreakdown(
                [
                  {
                    category: 'adults',
                    count: adults,
                    unitPrice: price.adultPrice
                  },
                  {
                    category: 'children',
                    count: children,
                    unitPrice: price.childPrice
                  },
                  {
                    category: 'infants',
                    count: infants,
                    unitPrice: price.infantPrice
                  }
                ],
                price.total,
                currency
              );

              assert.equal(
                result.total,
                convertPrice(price.total, currency).amount
              );

              assert.equal(
                result.rows.reduce(
                  (sum, row) =>
                    sum + Math.round(row.subtotal * 100),
                  0
                ),
                Math.round(result.total * 100)
              );

              assert.equal(result.baseTotal, price.total);
              assert.equal(result.priceGuaranteed, false);
              assert.equal(result.exchangeRateLocked, false);

              checked++;
            }
          }
        }

        assert.ok(checked > 0);
      });
    }
  }
}

test('Unavailable participant rate rejected', () => {
  assert.throws(() => buildPriceBreakdown(
    [{
      category: 'adults',
      count: 1,
      unitPrice: null
    }],
    0,
    'EUR'
  ));
});

test('Inconsistent base subtotal rejected', () => {
  assert.throws(() => buildPriceBreakdown(
    [{
      category: 'adults',
      count: 2,
      unitPrice: 50
    }],
    90,
    'EUR'
  ));
});

test('Negative participant count rejected', () => {
  assert.throws(() => buildPriceBreakdown(
    [{
      category: 'adults',
      count: -1,
      unitPrice: 50
    }],
    0,
    'EUR'
  ));
});

test('Unsupported currency falls back to EUR', () => {
  const result = buildPriceBreakdown(
    [{
      category: 'adults',
      count: 2,
      unitPrice: 50
    }],
    100,
    'INVALID'
  );

  assert.equal(result.currency, 'EUR');
  assert.equal(result.total, 100);
  assert.equal(result.fallback, true);
});

test('Free infant remains free after conversion', () => {
  const result = buildPriceBreakdown(
    [
      {
        category: 'adults',
        count: 2,
        unitPrice: 99
      },
      {
        category: 'infants',
        count: 1,
        unitPrice: 0
      }
    ],
    198,
    'USD'
  );

  assert.equal(result.rows[1].subtotal, 0);
});
