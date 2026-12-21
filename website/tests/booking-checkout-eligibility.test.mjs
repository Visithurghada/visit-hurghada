import test from 'node:test';
import assert from 'node:assert/strict';

import configs from '../src/data/booking-config.json' with { type: 'json' };
import policies from '../src/data/booking-policies.json' with { type: 'json' };
import settings from '../src/data/platform-settings.json' with { type: 'json' };

import {
  createEligibleCheckoutSelection
} from '../src/lib/booking-checkout-eligibility.ts';

const now = new Date('2027-01-01T10:00:00Z');

const fixture = {
  tourId: '3072',
  mode: 'private',
  date: '2027-01-04',
  departure: '05:00',
  participants: {
    adults: 2,
    children: 0,
    infants: 0
  },
  currency: 'EUR'
};

function evaluate(overrides = {}, config = configs['3072']) {

  return createEligibleCheckoutSelection(
    config,
    policies,
    {
      ...structuredClone(fixture),
      ...overrides
    },
    now
  );
}

for (const currency of ['EUR', 'USD', 'GBP']) {

  test(`Valid checkout selection: ${currency}`, () => {

    const result = evaluate({ currency });

    assert.ok(result);
    assert.equal(result.currency, currency);
    assert.equal(result.version, 1);
    assert.equal(result.tourId, '3072');
    assert.equal(result.createdAt, now.toISOString());
    assert.deepEqual(result.participants, fixture.participants);
  });
}

const invalidSelections = [
  ['Missing experience ID', { tourId: '' }],
  ['Invalid experience ID', { tourId: '../test' }],
  ['Invalid mode', { mode: 'unknown' }],
  ['Missing date', { date: '' }],
  ['Invalid date', { date: '2027-02-30' }],
  ['Past date', { date: '2026-12-30' }],
  ['Date beyond booking horizon', { date: '2029-01-01' }],
  ['Invalid departure', { departure: '99:00' }],
  ['Unscheduled departure', { departure: '12:00' }],
  ['Unsupported currency', { currency: 'XYZ' }],
  ['Lowercase currency', { currency: 'usd' }],
  ['Zero adults', {
    participants: { adults: 0, children: 1, infants: 0 }
  }],
  ['Negative participants', {
    participants: { adults: 2, children: -1, infants: 0 }
  }],
  ['Fractional participants', {
    participants: { adults: 1.5, children: 0, infants: 0 }
  }],
  ['Excessive participants', {
    participants: { adults: 9, children: 0, infants: 0 }
  }],
  ['NaN participants', {
    participants: { adults: NaN, children: 0, infants: 0 }
  }],
  ['String participants', {
    participants: { adults: '2', children: 0, infants: 0 }
  }],
  ['Missing participant data', { participants: null }]
];

for (const [label, overrides] of invalidSelections) {

  test(`Checkout rejected: ${label}`, () => {
    assert.equal(evaluate(overrides), null);
  });
}

test('Luxor shared checkout accepts Monday', () => {

  assert.ok(evaluate({ mode: 'shared' }));
});

test('Luxor shared checkout rejects Tuesday', () => {

  assert.equal(
    evaluate({
      mode: 'shared',
      date: '2027-01-05'
    }),
    null
  );
});

test('Dolphin Speedboat rejects solo adult', () => {

  assert.equal(
    evaluate({
      tourId: '12718',
      departure: '08:00',
      participants: {
        adults: 1,
        children: 0,
        infants: 0
      }
    }, configs['12718']),
    null
  );
});

test('Dolphin Speedboat accepts two adults', () => {

  assert.ok(
    evaluate({
      tourId: '12718',
      departure: '08:00'
    }, configs['12718'])
  );
});

test('Dolphin Speedboat requires departure selection', () => {

  assert.equal(
    evaluate({
      tourId: '12718',
      departure: null
    }, configs['12718']),
    null
  );
});

test('Liveaboard remains inquiry-only', () => {

  assert.equal(
    evaluate({
      tourId: '11911'
    }, configs['11911']),
    null
  );
});

test('Liveaboard stays outside ordinary checkout even if pricing is enabled', () => {
  const ordinary = structuredClone(configs['3072']);
  assert.equal(evaluate({ tourId: '11911' }, ordinary), null);
  ordinary.bookingModule = 'liveaboard';
  assert.equal(evaluate({ tourId: '3072' }, ordinary), null);
});

test('Disabled booking mode is rejected', () => {

  const config = structuredClone(configs['3072']);

  config.private.enabled = false;

  assert.equal(evaluate({}, config), null);
});

test('Invalid base currency is rejected', () => {

  const config = structuredClone(configs['3072']);

  config.currency = 'USD';

  assert.equal(evaluate({}, config), null);
});

test('Malformed pricing configuration fails closed', () => {

  const config = structuredClone(configs['3072']);

  config.private.pricingTiers = null;

  assert.equal(evaluate({}, config), null);
});

for (const currency of ['USD', 'GBP']) {

  test(`${currency}: invalid exchange rate blocks checkout`, () => {

    const original = settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [currency]: 0
      };

      assert.equal(evaluate({ currency }), null);

      assert.ok(evaluate({ currency: 'EUR' }));

    } finally {

      settings.currency.manualOverrides = original;
    }
  });

  test(`${currency}: conversion overflow blocks checkout`, () => {

    const original = settings.currency.manualOverrides;

    try {

      settings.currency.manualOverrides = {
        [currency]: Number.MAX_VALUE
      };

      assert.equal(evaluate({ currency }), null);

    } finally {

      settings.currency.manualOverrides = original;
    }
  });
}

test('Invalid current time is rejected', () => {

  assert.equal(
    createEligibleCheckoutSelection(
      configs['3072'],
      policies,
      fixture,
      new Date(NaN)
    ),
    null
  );
});

test('Checkout selection does not mutate its inputs', () => {

  const config = structuredClone(configs['3072']);
  const input = structuredClone(fixture);

  const originalConfig = structuredClone(config);
  const originalInput = structuredClone(input);

  assert.ok(
    createEligibleCheckoutSelection(
      config,
      policies,
      input,
      now
    )
  );

  assert.deepEqual(config, originalConfig);
  assert.deepEqual(input, originalInput);
});

test('Checkout eligibility does not activate reservations', () => {

  const result = evaluate();

  assert.ok(result);
  assert.equal(configs['3072'].bookingEnabled, false);
  assert.equal(policies.liveReservationsEnabled, false);
  assert.equal('canReserve' in result, false);
  assert.equal('canPay' in result, false);
});
