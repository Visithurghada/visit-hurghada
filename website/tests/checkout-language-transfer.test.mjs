import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHECKOUT_TRANSFER_FIELDS,
  CHECKOUT_LANGUAGE_TRANSFER_TTL_MS,
  createCheckoutLanguageTransfer,
  parseCheckoutLanguageTransfer
} from '../src/lib/checkout-language-transfer.ts';

const now = 1800000000000;

const selection = {
  version: 1,
  tourId: '3072',
  mode: 'shared',
  date: '2027-06-15',
  departure: null,
  participants: {
    adults: 2,
    children: 1,
    infants: 0
  },
  currency: 'EUR',
  createdAt: new Date(now).toISOString()
};

const values = {
  fields: Object.fromEntries(
    CHECKOUT_TRANSFER_FIELDS.map(
      key => [key, `Synthetic ${key}`]
    )
  ),
  paymentPreference: 'cash',
  participantAges: ['35', '32', '8'],
  admissionSelected: true
};

function create() {
  return createCheckoutLanguageTransfer(
    selection, 'en', 'de', values, now
  );
}

function parse(data, overrides = {}) {
  return parseCheckoutLanguageTransfer(
    JSON.stringify(data),
    overrides.selection ?? selection,
    overrides.language ?? 'de',
    overrides.now ?? now
  );
}

for (const currency of ['EUR', 'USD', 'GBP']) {
  for (const source of ['en', 'de']) {
    test(`Round trip: ${currency} ${source}`, () => {
      const booking = { ...selection, currency };
      const destination = source === 'en' ? 'de' : 'en';

      const transfer = createCheckoutLanguageTransfer(
        booking, source, destination, values, now
      );

      const restored = parse(transfer, {
        selection: booking,
        language: destination
      });

      assert.deepEqual(restored, transfer);
      assert.deepEqual(restored.fields, values.fields);
    });
  }
}

for (const field of CHECKOUT_TRANSFER_FIELDS) {
  test(`Preserves ${field}`, () => {
    assert.equal(
      parse(create()).fields[field],
      values.fields[field]
    );
  });
}

test('Excludes prohibited data', () => {
  const transfer = createCheckoutLanguageTransfer(
    selection, 'en', 'de',
    {
      ...values,
      termsAccepted: true,
      privacyAcknowledged: true,
      cardNumber: 'synthetic',
      quotation: { total: 999 },
      fields: {
        ...values.fields,
        password: 'synthetic'
      }
    },
    now
  );

  for (const key of [
    'termsAccepted',
    'privacyAcknowledged',
    'cardNumber',
    'quotation'
  ]) {
    assert.equal(Object.hasOwn(transfer, key), false);
  }

  assert.equal(
    Object.hasOwn(transfer.fields, 'password'),
    false
  );
});

test('Parser strips unknown properties', () => {
  const restored = parse({
    ...create(),
    termsAccepted: true,
    cardNumber: 'synthetic',
    fields: {
      ...values.fields,
      unknown: 'synthetic'
    }
  });

  assert.deepEqual(restored, create());
});

test('Accepts incomplete customer input', () => {
  const transfer = createCheckoutLanguageTransfer(
    selection, 'en', 'de',
    {
      fields: {
        'customer-email': 'unfinished@',
        'customer-first-name': ''
      },
      paymentPreference: null,
      participantAges: [''],
      admissionSelected: false
    },
    now
  );

  assert.deepEqual(parse(transfer), transfer);
});

test('Preserves Unicode and multiline requests', () => {
  const transfer = createCheckoutLanguageTransfer(
    selection, 'en', 'de',
    {
      ...values,
      fields: {
        'customer-first-name': 'Jörg',
        'customer-last-name': 'محمد',
        'customer-special-requests': 'Line 1\nLine 2'
      }
    },
    now
  );

  assert.deepEqual(parse(transfer), transfer);
});

for (const [label, patch] of [
  ['wrong version', { version: 2 }],
  ['wrong source', { sourceLanguage: 'fr' }],
  ['same language', { sourceLanguage: 'de' }],
  ['wrong destination', { destinationLanguage: 'en' }],
  ['wrong identity', { selectionIdentity: 'invalid' }],
  ['future timestamp', { createdAt: now + 1 }],
  ['negative timestamp', { createdAt: -1 }],
  ['fractional timestamp', { createdAt: now - 0.5 }],
  ['invalid payment', { paymentPreference: 'card' }],
  ['invalid age', { participantAges: ['abc'] }],
  ['numeric age', { participantAges: [30] }],
  ['invalid admission', { admissionSelected: 'true' }],
  ['invalid fields', { fields: [] }],
  ['invalid field value', {
    fields: { 'customer-email': 123 }
  }],
  ['oversized field', {
    fields: { 'customer-email': 'x'.repeat(10001) }
  }]
]) {
  test(`Rejects ${label}`, () => {
    assert.equal(parse({ ...create(), ...patch }), null);
  });
}

test('Rejects expired transfer', () => {
  assert.equal(parse(create(), {
    now: now + CHECKOUT_LANGUAGE_TRANSFER_TTL_MS
  }), null);
});

test('Accepts transfer immediately before expiry', () => {
  assert.ok(parse(create(), {
    now: now + CHECKOUT_LANGUAGE_TRANSFER_TTL_MS - 1
  }));
});

for (const patch of [
  { tourId: '11917' },
  { currency: 'GBP' },
  { date: '2027-06-16' },
  { mode: 'private' },
  { departure: '09:00' },
  { participants: { adults: 3, children: 1, infants: 0 } },
  { createdAt: new Date(now + 1000).toISOString() }
]) {
  test(`Rejects changed selection: ${Object.keys(patch)}`, () => {
    assert.equal(parse(create(), {
      selection: { ...selection, ...patch }
    }), null);
  });
}

test('Rejects malformed JSON', () => {
  assert.equal(
    parseCheckoutLanguageTransfer('{', selection, 'de', now),
    null
  );
});

test('Rejects missing transfer', () => {
  assert.equal(
    parseCheckoutLanguageTransfer(null, selection, 'de', now),
    null
  );
});

test('Rejects same-language creation', () => {
  assert.throws(() =>
    createCheckoutLanguageTransfer(
      selection, 'en', 'en', values, now
    )
  );
});
