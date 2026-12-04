import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getCheckoutPathLanguage,
  resolveCheckoutLanguageTransition
} from '../src/lib/checkout-language-navigation.ts';

const origin = 'https://visit-hurghada.de';

const english = `${origin}/en/checkout/`;
const german = `${origin}/de/checkout/`;

function intent(overrides = {}) {
  return {
    marked: true,
    href: '/de/checkout/',
    target: '',
    download: false,
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    ...overrides
  };
}

for (const [pathname, expected] of [
  ['/en/checkout/', 'en'],
  ['/en/checkout', 'en'],
  ['/de/checkout/', 'de'],
  ['/de/checkout', 'de'],
  ['/', null],
  ['/en/', null],
  ['/de/', null],
  ['/fr/checkout/', null],
  ['/en/checkout/extra/', null],
  ['/EN/checkout/', null],
  ['/en/checkout/?test=1', null],
  ['/en//checkout/', null]
]) {
  test(`Checkout path: ${pathname}`, () => {
    assert.equal(
      getCheckoutPathLanguage(pathname),
      expected
    );
  });
}

test('English to German checkout', () => {
  assert.deepEqual(
    resolveCheckoutLanguageTransition(
      english,
      intent()
    ),
    {
      sourceLanguage: 'en',
      destinationLanguage: 'de',
      destinationPath: '/de/checkout/'
    }
  );
});

test('German to English checkout', () => {
  assert.deepEqual(
    resolveCheckoutLanguageTransition(
      german,
      intent({ href: '/en/checkout/' })
    ),
    {
      sourceLanguage: 'de',
      destinationLanguage: 'en',
      destinationPath: '/en/checkout/'
    }
  );
});

for (const href of [
  '/de/checkout',
  '/de/checkout/',
  `${origin}/de/checkout/`,
  '../..' + '/de/checkout/'
]) {
  test(`Accept supported destination: ${href}`, () => {
    assert.equal(
      resolveCheckoutLanguageTransition(
        english,
        intent({ href })
      )?.destinationLanguage,
      'de'
    );
  });
}

for (const target of ['', '_self', '_SELF']) {
  test(`Accept same-tab target: ${target}`, () => {
    assert.ok(
      resolveCheckoutLanguageTransition(
        english,
        intent({ target })
      )
    );
  });
}

const rejectedIntents = [
  ['unmarked link', { marked: false }],
  ['download', { download: true }],
  ['cancelled event', { defaultPrevented: true }],
  ['middle click', { button: 1 }],
  ['right click', { button: 2 }],
  ['control click', { ctrlKey: true }],
  ['command click', { metaKey: true }],
  ['shift click', { shiftKey: true }],
  ['alt click', { altKey: true }],
  ['new tab', { target: '_blank' }],
  ['parent frame', { target: '_parent' }],
  ['top frame', { target: '_top' }],
  ['named frame', { target: 'other' }],
  ['same language', { href: '/en/checkout/' }],
  ['homepage', { href: '/de/' }],
  ['external origin', {
    href: 'https://example.invalid/de/checkout/'
  }],
  ['different port', {
    href: `${origin}:8443/de/checkout/`
  }],
  ['different protocol', {
    href: 'http://visit-hurghada.de/de/checkout/'
  }],
  ['protocol-relative external', {
    href: '//example.invalid/de/checkout/'
  }],
  ['unsupported language', {
    href: '/fr/checkout/'
  }],
  ['query string', {
    href: '/de/checkout/?test=1'
  }],
  ['fragment', {
    href: '/de/checkout/#test'
  }],
  ['credentials', {
    href: 'https://test@visit-hurghada.de/de/checkout/'
  }],
  ['empty href', { href: '' }],
  ['whitespace href', { href: ' ' }],
  ['invalid URL', { href: 'https://[' }],
  ['javascript URL', { href: 'javascript:void(0)' }],
  ['mail link', { href: 'mailto:test@example.invalid' }],
  ['extra path', { href: '/de/checkout/extra/' }],
  ['encoded path', { href: '/de/%63heckout/' }]
];

for (const [name, overrides] of rejectedIntents) {
  test(`Reject ${name}`, () => {
    assert.equal(
      resolveCheckoutLanguageTransition(
        english,
        intent(overrides)
      ),
      null
    );
  });
}

for (const source of [
  origin,
  `${origin}/en/`,
  `${origin}/trip/luxor-day-trip/`,
  `${origin}/fr/checkout/`,
  'not-a-url',
  'file:///en/checkout/'
]) {
  test(`Reject unsupported source: ${source}`, () => {
    assert.equal(
      resolveCheckoutLanguageTransition(
        source,
        intent()
      ),
      null
    );
  });
}

test('Keyboard-generated primary click is accepted', () => {
  assert.ok(
    resolveCheckoutLanguageTransition(
      english,
      intent({ button: 0 })
    )
  );
});

test('Development same-origin transition', () => {
  assert.equal(
    resolveCheckoutLanguageTransition(
      'http://127.0.0.1:4321/en/checkout/',
      intent()
    )?.destinationLanguage,
    'de'
  );
});
