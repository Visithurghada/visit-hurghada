import test from 'node:test';
import assert from 'node:assert/strict';

import routes from '../src/data/experience-routes.json' with { type: 'json' };
import configs from '../src/data/booking-config.json' with { type: 'json' };
import settings from '../src/data/platform-settings.json' with { type: 'json' };

import {
  getExperienceCardPricing
} from '../src/lib/experience-card-pricing.ts';

import {
  getExperienceStartingPrice
} from '../src/lib/booking-starting-price.ts';

import {
  getStartingPricePresentation
} from '../src/lib/booking-price-presentation.ts';

for (const id of Object.keys(routes)) {

  for (const language of ['en', 'de']) {

    for (const currency of ['EUR', 'USD', 'GBP']) {

      test(`${id} | ${language} | ${currency}`, () => {

        const config = configs[id];

        const card = getExperienceCardPricing(
          config,
          id === '11911',
          language,
          currency
        );

        if (id === '11911') {

          assert.equal(card.status, 'inquiry');
          assert.equal(card.mode, null);
          assert.equal(card.presentation, null);

          return;
        }

        const pricing =
          getExperienceStartingPrice(config);

        assert.equal(card.status, 'priced');

        assert.equal(
          card.mode.startingAdultRate,
          pricing.startingAdultRate
        );

        const sidebarMode = pricing.modes.find(
          item => item.mode === card.mode.mode
        );

        assert.ok(sidebarMode);

        assert.deepEqual(
          card.presentation,
          getStartingPricePresentation(
            sidebarMode,
            language,
            currency
          )
        );

        assert.equal(
          card.presentation.currency,
          currency
        );

        assert.equal(
          card.presentation.fallback,
          false
        );
      });
    }
  }
}

test('Missing configuration is unavailable', () => {

  assert.equal(
    getExperienceCardPricing(
      null, false, 'en', 'EUR'
    ).status,
    'unavailable'
  );
});

test('Malformed configuration fails closed', () => {

  const result = getExperienceCardPricing(
    {}, false, 'en', 'EUR'
  );

  assert.equal(result.status, 'unavailable');
  assert.equal(result.presentation, null);
});

test('Inquiry-only metadata overrides priced configuration', () => {

  const result = getExperienceCardPricing(
    configs['3072'], true, 'en', 'EUR'
  );

  assert.equal(result.status, 'inquiry');
  assert.equal(result.presentation, null);
});

test('Liveaboard configuration remains inquiry-only', () => {

  const result = getExperienceCardPricing(
    configs['11911'], false, 'en', 'EUR'
  );

  assert.equal(result.status, 'inquiry');
  assert.equal(result.mode, null);
});

test('Unsupported currency falls back to EUR', () => {

  const result = getExperienceCardPricing(
    configs['3072'], false, 'en', 'XYZ'
  );

  assert.equal(result.status, 'priced');
  assert.equal(result.presentation.currency, 'EUR');
  assert.equal(result.presentation.fallback, true);
});

for (const currency of ['USD', 'GBP']) {

  test(`${currency}: invalid rate falls back safely`, () => {

    const original =
      settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [currency]: -1
      };

      for (const language of ['en', 'de']) {

        const result = getExperienceCardPricing(
          configs['3072'],
          false,
          language,
          currency
        );

        assert.equal(result.status, 'priced');
        assert.equal(result.presentation.currency, 'EUR');
        assert.equal(result.presentation.fallback, true);
        assert.ok(result.presentation.currencyNote);
      }

    } finally {

      settings.currency.manualOverrides = original;
    }
  });

  test(`${currency}: conversion overflow fails closed`, () => {

    const original =
      settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [currency]: Number.MAX_VALUE
      };

      const result = getExperienceCardPricing(
        configs['3072'],
        false,
        'en',
        currency
      );

      assert.equal(result.status, 'unavailable');
      assert.equal(result.presentation, null);

    } finally {

      settings.currency.manualOverrides = original;
    }
  });
}

test('Pricing adapter does not mutate configuration', () => {

  const config = structuredClone(configs['3072']);
  const original = structuredClone(config);

  getExperienceCardPricing(
    config, false, 'en', 'EUR'
  );

  assert.deepEqual(config, original);
});
