import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { chromium } from 'playwright';

const source = fs.readFileSync(
  'src/lib/checkout-language-transfer-fields.ts',
  'utf8'
);

const contract = fs.readFileSync(
  'src/lib/checkout-language-transfer.ts',
  'utf8'
);

function compile(source) {
  return ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext
    }
  }).outputText;
}

function dataModule(source) {
  return 'data:text/javascript;base64,' +
    Buffer.from(source).toString('base64');
}

const contractModule = dataModule(
  compile(contract).replace(
    /import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/checkout-selection\.ts['"];?/,
    'const parseCheckoutSelection = () => null;'
  )
);

const adapterModule = dataModule(
  compile(source).replace(
    './checkout-language-transfer.ts',
    contractModule
  )
);

const markup = `
  <input id="customer-first-name">
  <input id="customer-last-name">
  <input id="customer-email" type="email">
  <input id="customer-phone" type="tel">
  <input id="customer-country">
  <textarea id="customer-special-requests"></textarea>

  <select id="pickup-zone">
    <option value="">Select</option>
    <option value="hurghada">Hurghada</option>
    <option value="el-gouna">El Gouna</option>
    <option value="disabled" disabled>Disabled</option>
    <optgroup label="Unavailable" disabled>
      <option value="group-disabled">Unavailable</option>
    </optgroup>
  </select>

  <input id="pickup-hotel">
  <input id="pickup-room">

  <input type="radio"
    name="payment-preference" value="online" checked>

  <input type="radio"
    name="payment-preference" value="cash">

  <section id="checkout-participant-ages">
    <input type="number" data-participant-age>
    <input type="number" data-participant-age>
    <input type="number" data-participant-age>
    <input type="checkbox" id="age-admission-selected">
  </section>

  <input type="checkbox" id="terms-accepted">
  <input type="checkbox" id="privacy-acknowledged">
  <input id="card-number">
  <input id="quotation-total">
`;

const fixture = {
  fields: {
    'customer-first-name': 'Jörg',
    'customer-last-name': 'محمد',
    'customer-email': 'test@example.invalid',
    'customer-phone': '+12025550123',
    'customer-country': 'Germany',
    'customer-special-requests': 'Line 1\nLine 2',
    'pickup-zone': 'el-gouna',
    'pickup-hotel': 'Test Hotel',
    'pickup-room': '101'
  },
  paymentPreference: 'cash',
  participantAges: ['35', '32', '8'],
  admissionSelected: true
};

let browser;

test.before(async () => {
  browser = await chromium.launch({
    headless: true
  });
});

test.after(async () => {
  await browser?.close();
});

async function run(action, values = fixture) {
  const context = await browser.newContext({
    serviceWorkers: 'block'
  });

  try {
    const page = await context.newPage();

    await page.route('**/*', route => route.abort());

    await page.setContent(markup);

    return await page.evaluate(
      async ({ module, action, values }) => {
        const {
          captureCheckoutTransferFields: capture,
          restoreCheckoutTransferFields: restore
        } = await import(module);

        const byId = id =>
          document.getElementById(id);

        const result = () =>
          restore(document, values, true);

        switch (action) {
          case 'roundtrip': {
            const restored = result();

            return {
              restored,
              captured: capture(document, true)
            };
          }

          case 'production': {
            const restored =
              restore(document, values, false);

            return {
              restored,
              captured: capture(document, false),
              actualAges: Array.from(
                document.querySelectorAll(
                  '[data-participant-age]'
                )
              ).map(element => element.value),
              actualAdmission:
                byId('age-admission-selected').checked
            };
          }

          case 'missing-field':
            byId('customer-email').remove();
            return result();

          case 'disabled-field':
            byId('customer-phone').disabled = true;
            return result();

          case 'wrong-field-type':
            byId('customer-email').type = 'password';
            return result();

          case 'disabled-payment':
            document.querySelector(
              '[value="cash"]'
            ).disabled = true;
            return result();

          case 'missing-age':
            document.querySelector(
              '[data-participant-age]'
            ).remove();
            return result();

          case 'disabled-age':
            document.querySelector(
              '[data-participant-age]'
            ).disabled = true;
            return result();

          case 'hidden-age-section':
            byId('checkout-participant-ages').hidden = true;
            return result();

          case 'missing-admission':
            byId('age-admission-selected').remove();
            return result();

          case 'disabled-admission':
            byId('age-admission-selected').disabled = true;
            return result();

          case 'invalid-pickup':
            byId('pickup-zone').value = 'hurghada';

            return {
              restored: result(),
              value: byId('pickup-zone').value
            };

          case 'excluded': {
            byId('terms-accepted').checked = true;
            byId('privacy-acknowledged').checked = true;
            byId('card-number').value = 'synthetic';
            byId('quotation-total').value = '999';

            const captured = capture(document, true);

            byId('terms-accepted').checked = false;
            byId('privacy-acknowledged').checked = false;
            byId('card-number').value = '';
            byId('quotation-total').value = '';

            restore(document, {
              ...values,
              fields: {
                ...values.fields,
                'card-number': 'synthetic',
                'quotation-total': '999'
              },
              termsAccepted: true,
              privacyAcknowledged: true
            }, true);

            return {
              captured,
              terms: byId('terms-accepted').checked,
              privacy: byId('privacy-acknowledged').checked,
              card: byId('card-number').value,
              quotation: byId('quotation-total').value
            };
          }

          case 'events': {
            let count = 0;

            for (const type of ['input', 'change']) {
              document.addEventListener(
                type, () => count++
              );
            }

            result();
            return count;
          }

          default:
            throw new Error('Unknown test action');
        }
      },
      {
        module: adapterModule,
        action,
        values
      }
    );
  } finally {
    await context.close();
  }
}

test('Complete development field round trip', async () => {
  const result = await run('roundtrip');

  assert.equal(result.restored.complete, true);
  assert.equal(result.restored.restored.length, 12);
  assert.deepEqual(result.captured, fixture);
});

test('Production cannot restore development controls', async () => {
  const result = await run('production');

  assert.deepEqual(
    result.captured.participantAges,
    []
  );

  assert.equal(
    result.captured.admissionSelected,
    false
  );

  assert.deepEqual(result.actualAges, ['', '', '']);
  assert.equal(result.actualAdmission, false);

  assert.deepEqual(
    result.restored.unavailable,
    ['participant-ages', 'age-admission-selected']
  );

  assert.deepEqual(
    result.captured.fields,
    fixture.fields
  );
});

for (const [action, expected] of [
  ['missing-field', 'customer-email'],
  ['disabled-field', 'customer-phone'],
  ['wrong-field-type', 'customer-email'],
  ['disabled-payment', 'payment-preference'],
  ['missing-age', 'participant-ages'],
  ['disabled-age', 'participant-ages'],
  ['hidden-age-section', 'participant-ages'],
  ['missing-admission', 'age-admission-selected'],
  ['disabled-admission', 'age-admission-selected']
]) {
  test(`Reports ${action}`, async () => {
    const result = await run(action);

    assert.equal(result.complete, false);
    assert.ok(
      result.unavailable.includes(expected)
    );
  });
}

for (const value of [
  'unknown',
  'disabled',
  'group-disabled'
]) {
  test(`Rejects unavailable pickup: ${value}`, async () => {
    const result = await run('invalid-pickup', {
      ...fixture,
      fields: {
        ...fixture.fields,
        'pickup-zone': value
      }
    });

    assert.equal(result.restored.complete, false);

    assert.ok(
      result.restored.unavailable.includes(
        'pickup-zone'
      )
    );

    assert.equal(result.value, 'hurghada');
  });
}

test('Legal, payment credentials and prices excluded', async () => {
  const result = await run('excluded');

  for (const key of [
    'terms-accepted',
    'privacy-acknowledged',
    'card-number',
    'quotation-total'
  ]) {
    assert.equal(
      Object.hasOwn(result.captured.fields, key),
      false
    );
  }

  assert.equal(result.terms, false);
  assert.equal(result.privacy, false);
  assert.equal(result.card, '');
  assert.equal(result.quotation, '');
});

test('Incomplete input survives restoration', async () => {
  const values = {
    ...fixture,
    fields: {
      'customer-first-name': '',
      'customer-email': 'unfinished@',
      'pickup-zone': ''
    },
    participantAges: ['', '32', ''],
    admissionSelected: false
  };

  const result = await run('roundtrip', values);

  assert.equal(result.restored.complete, true);

  for (const [id, value] of Object.entries(values.fields)) {
    assert.equal(result.captured.fields[id], value);
  }

  assert.deepEqual(
    result.captured.participantAges,
    values.participantAges
  );

  assert.equal(result.captured.admissionSelected, false);
});

test('Restoration does not trigger premature events', async () => {
  assert.equal(await run('events'), 0);
});
