import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  getExperienceStartingPrice,
  getModeStartingPrice
} from '../src/lib/booking-starting-price.ts';

import {
  calculatePrice
} from '../src/lib/booking-pricing.ts';

const configs = JSON.parse(
  readFileSync(
    'src/data/booking-config.json',
    'utf8'
  )
);

const expected = [
  ['3072', 'private', 99, 6, 269],
  ['3072', 'shared', 99, 1, 99],
  ['11464', 'private', 20, 5, 80],
  ['11535', 'private', 20, 5, 80],
  ['11636', 'private', 99, 6, 269],
  ['11683', 'private', 55, 7, 158],
  ['11714', 'shared', 30, 1, 30],
  ['11728', 'shared', 49, 1, 49],
  ['11809', 'shared', 49, 1, 49],
  ['11821', 'shared', 29, 1, 29],
  ['11851', 'shared', 29, 1, 29],
  ['11857', 'shared', 29, 1, 29],
  ['11882', 'shared', 49, 1, 49],
  ['11917', 'private', 10, 2, 20],
  ['12718', 'private', 60, 2, 120],
  ['vh-000001', 'private', 60, 2, 120]
];

for (const [
  id,
  mode,
  rate,
  adults,
  subtotal
] of expected) {

  test(`${id}: ${mode} starting price`, () => {

    const result = getModeStartingPrice(
      configs[id],
      mode
    );

    assert.ok(result);

    assert.equal(
      result.startingAdultRate,
      rate
    );

    assert.equal(
      result.adultsRequiredForStartingRate,
      adults
    );

    assert.equal(
      result.minimumAdultOnlySubtotal,
      subtotal
    );

    assert.equal(result.currency, 'EUR');
  });

  test(`${id}: ${mode} pricing engine parity`, () => {

    const result = getModeStartingPrice(
      configs[id],
      mode
    );

    assert.ok(result);

    for (const option of result.options) {

      const price = calculatePrice(
        configs[id],
        mode,
        {
          adults: option.adults,
          children: 0,
          infants: 0
        }
      );

      assert.equal(price.valid, true);
      assert.equal(price.adultPrice, option.adultRate);
      assert.equal(price.total, option.subtotal);
    }
  });
}

test('Liveaboard remains inquiry-only', () => {

  const result = getExperienceStartingPrice(
    configs['11911']
  );

  assert.equal(result.status, 'inquiry');
  assert.equal(result.startingAdultRate, null);
  assert.deepEqual(result.modes, []);
});

test('Luxor preserves both booking modes', () => {

  const result = getExperienceStartingPrice(
    configs['3072']
  );

  assert.equal(result.status, 'priced');
  assert.equal(result.startingAdultRate, 99);
  assert.equal(result.modes.length, 2);
});

test('Cairo starting rate requires six adults', () => {

  const result = getModeStartingPrice(
    configs['11636'],
    'private'
  );

  assert.deepEqual(
    result.startingRateAdultCounts,
    [6, 7, 8]
  );

  assert.equal(result.soloAdultPrice, 269);
  assert.equal(result.groupDependent, true);
});

test('Dolphin Speedboat prohibits solo pricing', () => {

  const result = getModeStartingPrice(
    configs['12718'],
    'private'
  );

  assert.equal(result.soloAdultPrice, null);
  assert.equal(result.minimumAdults, 2);
  assert.equal(result.maximumAdults, 6);
  assert.equal(result.groupDependent, false);
});

test('Private Orange Bay prohibits solo pricing', () => {

  const result = getModeStartingPrice(
    configs['vh-000001'],
    'private'
  );

  assert.equal(result.soloAdultPrice, null);
  assert.equal(result.minimumAdults, 2);
});

test('Mini Egypt Park requires two paying guests', () => {

  const result = getModeStartingPrice(
    configs['11917'],
    'private'
  );

  assert.equal(result.soloAdultPrice, null);
  assert.equal(result.minimumAdultOnlySubtotal, 20);
});

test('Disabled booking modes have no price', () => {

  assert.equal(
    getModeStartingPrice(configs['11636'], 'shared'),
    null
  );

  assert.equal(
    getModeStartingPrice(configs['11714'], 'private'),
    null
  );
});

test('Unknown experience has no starting price', () => {

  const result = getExperienceStartingPrice(undefined);

  assert.equal(result.status, 'unavailable');
  assert.equal(result.startingAdultRate, null);
});

test('Invalid capacity fails closed', () => {

  const config = structuredClone(configs['11636']);

  for (const maximum of [null, 0, -1, 1.5, 1001]) {

    config.private.maximumGuests = maximum;

    assert.equal(
      getModeStartingPrice(config, 'private'),
      null
    );
  }
});

test('Missing adult rates are not advertised', () => {

  const config = structuredClone(configs['11714']);

  config.shared.adultPrice = null;

  assert.equal(
    getModeStartingPrice(config, 'shared'),
    null
  );
});

test('Missing currency prevents price advertising', () => {

  const config = structuredClone(configs['11636']);

  config.currency = null;

  assert.equal(
    getExperienceStartingPrice(config).status,
    'unavailable'
  );
});

test('Starting prices never guarantee inventory', () => {

  for (const config of Object.values(configs)) {

    const result = getExperienceStartingPrice(config);

    assert.equal(result.priceGuaranteed, false);
    assert.equal(result.inventoryConfirmed, false);
  }
});

test('Starting prices do not activate bookings', () => {

  for (const config of Object.values(configs)) {

    const before = structuredClone(config);

    getExperienceStartingPrice(config);

    assert.deepEqual(config, before);
    assert.equal(config.bookingEnabled, false);
  }
});
