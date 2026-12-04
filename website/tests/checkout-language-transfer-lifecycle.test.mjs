import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clearMatchingCheckoutTransfer,
  getCheckoutTransferRemainingTime,
  createCheckoutTransferLifecycle
} from '../src/lib/checkout-language-transfer-lifecycle.ts';

import {
  CHECKOUT_LANGUAGE_TRANSFER_KEY as key
} from '../src/lib/checkout-language-transfer.ts';

function storage(initial = null) {
  const values = new Map([
    ['vh-checkout-selection', 'preserve-selection'],
    ['unrelated', 'preserve-unrelated']
  ]);

  if (initial !== null) {
    values.set(key, initial);
  }

  return {
    getItem(name) {
      return values.get(name) ?? null;
    },
    setItem(name, value) {
      values.set(name, value);
    },
    removeItem(name) {
      values.delete(name);
    }
  };
}

test('Removes matching transfer only', () => {
  const s = storage('original');

  assert.equal(
    clearMatchingCheckoutTransfer(s, 'original'),
    'removed'
  );

  assert.equal(s.getItem(key), null);

  assert.equal(
    s.getItem('vh-checkout-selection'),
    'preserve-selection'
  );

  assert.equal(
    s.getItem('unrelated'),
    'preserve-unrelated'
  );
});

test('Missing transfer is harmless', () => {
  assert.equal(
    clearMatchingCheckoutTransfer(
      storage(),
      'original'
    ),
    'missing'
  );
});

test('Older cleanup preserves replacement', () => {
  const s = storage('replacement');

  assert.equal(
    clearMatchingCheckoutTransfer(s, 'original'),
    'replaced'
  );

  assert.equal(
    s.getItem(key),
    'replacement'
  );
});

test('Read failure is handled', () => {
  const s = storage('original');

  s.getItem = () => {
    throw new Error('Synthetic read failure');
  };

  assert.equal(
    clearMatchingCheckoutTransfer(s, 'original'),
    'storage-error'
  );
});

test('Removal failure is handled', () => {
  const s = storage('original');

  s.removeItem = () => {
    throw new Error('Synthetic removal failure');
  };

  assert.equal(
    clearMatchingCheckoutTransfer(s, 'original'),
    'storage-error'
  );
});

test('Silent removal failure is detected', () => {
  const s = storage('original');

  s.removeItem = () => {};

  assert.equal(
    clearMatchingCheckoutTransfer(s, 'original'),
    'storage-error'
  );
});

const now = 100000;

for (const [name, createdAt, expected] of [
  ['fresh', now, 60000],
  ['one second old', now - 1000, 59000],
  ['one millisecond remaining', now - 59999, 1],
  ['exact expiration', now - 60000, 0],
  ['expired', now - 60001, 0],
  ['future', now + 1, 0],
  ['negative', -1, 0],
  ['fractional', now - 0.5, 0],
  ['string', String(now), 0],
  ['null', null, 0]
]) {
  test(`Remaining lifetime: ${name}`, () => {
    assert.equal(
      getCheckoutTransferRemainingTime(
        JSON.stringify({
          version: 1,
          createdAt
        }),
        now
      ),
      expected
    );
  });
}

for (const [name, raw] of [
  ['empty', ''],
  ['malformed', '{'],
  ['null', 'null'],
  ['array', '[]'],
  ['missing timestamp', '{"version":1}'],
  ['wrong version', JSON.stringify({
    version: 2,
    createdAt: now
  })],
  ['oversized', 'x'.repeat(250001)]
]) {
  test(`Reject invalid lifetime: ${name}`, () => {
    assert.equal(
      getCheckoutTransferRemainingTime(raw, now),
      0
    );
  });
}

for (const invalidNow of [
  -1, 0.5, NaN, Infinity
]) {
  test(`Reject invalid clock: ${invalidNow}`, () => {
    assert.equal(
      getCheckoutTransferRemainingTime(
        JSON.stringify({
          version: 1,
          createdAt: now
        }),
        invalidNow
      ),
      0
    );
  });
}

function browserFixture() {
  const browser = new EventTarget();

  browser.document = new EventTarget();
  browser.document.visibilityState = 'visible';

  browser.sessionStorage = storage();

  const timers = new Map();

  let nextId = 0;

  browser.setTimeout = (callback, delay) => {
    const id = ++nextId;

    timers.set(id, { callback, delay });

    return id;
  };

  browser.clearTimeout = id => {
    timers.delete(id);
  };

  function runTimer(delay) {
    const entry = [...timers.entries()].find(
      ([, timer]) => timer.delay === delay
    );

    assert.ok(entry, `Missing timer: ${delay}`);

    timers.delete(entry[0]);

    entry[1].callback();
  }

  function freshTransfer(marker = 'original') {
    const raw = JSON.stringify({
      version: 1,
      createdAt: Date.now(),
      marker
    });

    browser.sessionStorage.setItem(key, raw);

    return raw;
  }

  function persistedPageShow() {
    const event = new Event('pageshow');

    Object.defineProperty(event, 'persisted', {
      value: true
    });

    browser.dispatchEvent(event);
  }

  return {
    browser,
    timers,
    runTimer,
    freshTransfer,
    persistedPageShow
  };
}

test('Late cancellation removes tracked transfer', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  event.preventDefault();

  f.runTimer(0);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );

  assert.equal(f.timers.size, 0);
});

test('Successful click preserves transfer', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  const raw = f.freshTransfer();

  lifecycle.track(new Event('click'));

  f.runTimer(0);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    raw
  );
});

test('Page departure preserves valid transfer', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  const raw = f.freshTransfer();

  lifecycle.track(new Event('click'));

  f.browser.dispatchEvent(new Event('pagehide'));

  assert.equal(f.timers.size, 0);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    raw
  );
});

test('Persisted pageshow removes unused transfer', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  lifecycle.track(new Event('click'));

  f.browser.dispatchEvent(new Event('pagehide'));

  f.persistedPageShow();

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );
});

test('Persisted pageshow preserves replacement', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  lifecycle.track(new Event('click'));

  f.browser.dispatchEvent(new Event('pagehide'));

  const replacement = f.freshTransfer('new');

  f.persistedPageShow();

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    replacement
  );
});

test('Repeated tracking replaces old timers', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const oldEvent = new Event('click', {
    cancelable: true
  });

  lifecycle.track(oldEvent);

  oldEvent.preventDefault();

  const replacement = f.freshTransfer('new');

  lifecycle.track(new Event('click'));

  f.runTimer(0);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    replacement
  );

  assert.equal(f.timers.size, 1);
});

test('Expired transfer is removed immediately', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.browser.sessionStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      createdAt: Date.now() - 61000
    })
  );

  lifecycle.track(new Event('click'));

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );

  assert.equal(f.timers.size, 0);
});

test('Cleanup failure invokes warning callback', () => {
  const f = browserFixture();

  let warnings = 0;

  const lifecycle =
    createCheckoutTransferLifecycle(
      f.browser,
      () => warnings++
    );

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  assert.equal(warnings, 1);
});

test('Missing stored transfer rejects tracking', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  assert.throws(
    () => lifecycle.track(new Event('click')),
    /Stored checkout transfer is unavailable/
  );
});

test('Visibility retries pending cleanup immediately', () => {
  const f = browserFixture();

  let warnings = 0;

  const lifecycle =
    createCheckoutTransferLifecycle(
      f.browser,
      () => warnings++
    );

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  assert.equal(warnings, 1);
  assert.notEqual(
    f.browser.sessionStorage.getItem(key),
    null
  );

  f.browser.sessionStorage.removeItem =
    originalRemove;

  f.browser.document.dispatchEvent(
    new Event('visibilitychange')
  );

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );

  assert.equal(f.timers.size, 0);
  assert.equal(warnings, 1);
});

test('Automatic retry removes transfer after recovery', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  f.browser.sessionStorage.removeItem =
    originalRemove;

  f.runTimer(1000);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );

  assert.equal(f.timers.size, 0);
});

test('Persistent failure has bounded retries and one warning', () => {
  const f = browserFixture();

  let warnings = 0;
  let removals = 0;

  const lifecycle =
    createCheckoutTransferLifecycle(
      f.browser,
      () => warnings++
    );

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  f.browser.sessionStorage.removeItem = () => {
    removals++;
  };

  event.preventDefault();

  f.runTimer(0);

  for (let attempt = 0; attempt < 5; attempt++) {
    f.runTimer(1000);
  }

  assert.equal(removals, 6);
  assert.equal(warnings, 1);
  assert.equal(f.timers.size, 0);
});

test('Visibility recovery remains available after retry exhaustion', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  for (let attempt = 0; attempt < 5; attempt++) {
    f.runTimer(1000);
  }

  f.browser.sessionStorage.removeItem =
    originalRemove;

  f.browser.document.dispatchEvent(
    new Event('visibilitychange')
  );

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );

  assert.equal(f.timers.size, 0);
});

test('Pending cleanup preserves a newer transfer', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  const replacement =
    f.freshTransfer('replacement');

  f.browser.sessionStorage.removeItem =
    originalRemove;

  f.runTimer(1000);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    replacement
  );

  assert.equal(f.timers.size, 0);
});

test('New tracking cancels previous cleanup retries', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  f.browser.sessionStorage.removeItem =
    originalRemove;

  const replacement =
    f.freshTransfer('replacement');

  lifecycle.track(new Event('click'));

  f.runTimer(0);

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    replacement
  );

  assert.equal(f.timers.size, 1);
});

test('Page departure stops pending cleanup retry timers', () => {
  const f = browserFixture();

  const lifecycle =
    createCheckoutTransferLifecycle(f.browser);

  f.freshTransfer();

  const event = new Event('click', {
    cancelable: true
  });

  lifecycle.track(event);

  const originalRemove =
    f.browser.sessionStorage.removeItem;

  f.browser.sessionStorage.removeItem = () => {};

  event.preventDefault();

  f.runTimer(0);

  f.browser.dispatchEvent(new Event('pagehide'));

  assert.equal(f.timers.size, 0);

  f.browser.sessionStorage.removeItem =
    originalRemove;

  f.persistedPageShow();

  assert.equal(
    f.browser.sessionStorage.getItem(key),
    null
  );
});
