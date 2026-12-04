import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHECKOUT_LANGUAGE_TRANSFER_KEY as KEY,
  CHECKOUT_LANGUAGE_TRANSFER_TTL_MS as TTL
} from '../src/lib/checkout-language-transfer.ts';

import {
  clearCheckoutLanguageTransfer,
  storeCheckoutLanguageTransfer,
  consumeCheckoutLanguageTransfer
} from '../src/lib/checkout-language-transfer-storage.ts';

const now = 1800000000000;

const selection = {
  version: 1,
  tourId: '3072',
  mode: 'shared',
  date: '2027-06-15',
  departure: '05:00',
  participants: {
    adults: 2,
    children: 1,
    infants: 0
  },
  currency: 'EUR',
  createdAt: new Date(now).toISOString()
};

const values = {
  fields: {
    'customer-first-name': 'Synthetic',
    'customer-last-name': 'Traveller',
    'customer-email': 'test@example.invalid',
    'pickup-zone': 'el-gouna'
  },
  paymentPreference: 'cash',
  participantAges: ['35', '32', '8'],
  admissionSelected: true
};

function memoryStorage() {
  const data = new Map();

  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: key => {
      data.delete(key);
    }
  };
}

function store(storage, options = {}) {
  return storeCheckoutLanguageTransfer(
    storage,
    options.selection ?? selection,
    options.source ?? 'en',
    options.destination ?? 'de',
    options.values ?? values,
    options.now ?? now
  );
}

function consume(storage, options = {}) {
  return consumeCheckoutLanguageTransfer(
    storage,
    Object.hasOwn(options, 'selection')
      ? options.selection
      : selection,
    options.destination ?? 'de',
    options.now ?? now
  );
}

for (const currency of ['EUR', 'USD', 'GBP']) {
  for (const source of ['en', 'de']) {
    test(`Single-use round trip ${currency} ${source}`, () => {
      const storage = memoryStorage();

      const booking = {
        ...selection,
        currency
      };

      const destination =
        source === 'en' ? 'de' : 'en';

      assert.deepEqual(
        store(storage, {
          selection: booking,
          source,
          destination
        }),
        { status: 'stored' }
      );

      const result = consume(storage, {
        selection: booking,
        destination
      });

      assert.equal(result.status, 'restored');
      assert.deepEqual(result.transfer.fields, values.fields);
      assert.equal(result.transfer.paymentPreference, 'cash');
      assert.deepEqual(result.transfer.participantAges, values.participantAges);
      assert.equal(result.transfer.admissionSelected, true);
      assert.equal(storage.getItem(KEY), null);

      assert.deepEqual(
        consume(storage, {
          selection: booking,
          destination
        }),
        { status: 'missing' }
      );
    });
  }
}

test('Missing transfer', () => {
  assert.deepEqual(
    consume(memoryStorage()),
    { status: 'missing' }
  );
});

test('Explicit cleanup preserves unrelated storage', () => {
  const storage = memoryStorage();

  storage.setItem('vh-checkout-selection', 'original');
  storage.setItem('unrelated', 'unchanged');

  assert.equal(store(storage).status, 'stored');
  assert.equal(clearCheckoutLanguageTransfer(storage), true);

  assert.equal(storage.getItem(KEY), null);
  assert.equal(
    storage.getItem('vh-checkout-selection'),
    'original'
  );
  assert.equal(
    storage.getItem('unrelated'),
    'unchanged'
  );
});

test('New transfer replaces previous transfer', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  assert.equal(
    store(storage, {
      values: {
        ...values,
        fields: {
          'customer-first-name': 'Replacement'
        }
      }
    }).status,
    'stored'
  );

  const result = consume(storage);

  assert.equal(result.status, 'restored');
  assert.deepEqual(result.transfer.fields, {
    'customer-first-name': 'Replacement'
  });
});

for (const [label, options] of [
  ['expired', { now: now + TTL }],
  ['future timestamp', { now: now - 1 }],
  ['wrong destination', { destination: 'en' }],
  ['missing booking', { selection: null }],
  ['changed tour', {
    selection: { ...selection, tourId: '11917' }
  }],
  ['changed date', {
    selection: { ...selection, date: '2027-06-16' }
  }],
  ['changed currency', {
    selection: { ...selection, currency: 'GBP' }
  }],
  ['changed participants', {
    selection: {
      ...selection,
      participants: {
        adults: 3,
        children: 1,
        infants: 0
      }
    }
  }]
]) {
  test(`Rejects and removes ${label}`, () => {
    const storage = memoryStorage();

    assert.equal(store(storage).status, 'stored');

    assert.deepEqual(
      consume(storage, options),
      { status: 'invalid' }
    );

    assert.equal(storage.getItem(KEY), null);
  });
}

for (const raw of [
  '',
  '{',
  'null',
  '[]',
  '{"version":99}',
  'x'.repeat(250001)
]) {
  test(`Removes invalid payload length=${raw.length}`, () => {
    const storage = memoryStorage();

    storage.setItem(KEY, raw);

    assert.deepEqual(
      consume(storage),
      { status: 'invalid' }
    );

    assert.equal(storage.getItem(KEY), null);
  });
}

test('Accepts transfer immediately before expiry', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  assert.equal(
    consume(storage, {
      now: now + TTL - 1
    }).status,
    'restored'
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Invalid creation removes stale transfer', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  assert.deepEqual(
    store(storage, {
      source: 'en',
      destination: 'en'
    }),
    { status: 'invalid' }
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Oversized serialized payload is rejected before write', () => {
  const storage = memoryStorage();

  const fields = Object.fromEntries(
    [
      'customer-first-name',
      'customer-last-name',
      'customer-email',
      'customer-phone',
      'customer-country',
      'customer-special-requests',
      'pickup-zone',
      'pickup-hotel',
      'pickup-room'
    ].map(key => [key, '\u0000'.repeat(10000)])
  );

  assert.deepEqual(
    store(storage, {
      values: { ...values, fields }
    }),
    { status: 'invalid' }
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Storage read failure', () => {
  const storage = memoryStorage();

  storage.getItem = () => {
    throw new Error('Storage unavailable');
  };

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );

  assert.deepEqual(
    consume(storage),
    { status: 'storage-error' }
  );
});

test('Storage quota failure', () => {
  const storage = memoryStorage();

  storage.setItem = () => {
    throw new Error('Quota exceeded');
  };

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Write followed by exception is cleaned up', () => {
  const storage = memoryStorage();
  const original = storage.setItem;

  storage.setItem = (key, value) => {
    original(key, value);
    throw new Error('Synthetic write failure');
  };

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Silent write failure', () => {
  const storage = memoryStorage();

  storage.setItem = () => {};

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );
});

test('Corrupted storage write is removed', () => {
  const storage = memoryStorage();
  const original = storage.setItem;

  storage.setItem = key => {
    original(key, 'corrupted');
  };

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );

  assert.equal(storage.getItem(KEY), null);
});

test('Removal exception prevents restoration', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  storage.removeItem = () => {
    throw new Error('Removal unavailable');
  };

  assert.deepEqual(
    consume(storage),
    { status: 'storage-error' }
  );
});

test('Silent removal failure prevents restoration', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  storage.removeItem = () => {};

  assert.deepEqual(
    consume(storage),
    { status: 'storage-error' }
  );

  assert.equal(
    clearCheckoutLanguageTransfer(storage),
    false
  );
});

test('Storage removal failure prevents replacement', () => {
  const storage = memoryStorage();

  assert.equal(store(storage).status, 'stored');

  const previous = storage.getItem(KEY);

  storage.removeItem = () => {};

  assert.deepEqual(
    store(storage),
    { status: 'storage-error' }
  );

  assert.equal(storage.getItem(KEY), previous);
});

test('No personal data in write result', () => {
  const storage = memoryStorage();

  assert.deepEqual(
    store(storage),
    { status: 'stored' }
  );
});
