import {
  CHECKOUT_LANGUAGE_TRANSFER_KEY,
  CHECKOUT_LANGUAGE_TRANSFER_TTL_MS
} from './checkout-language-transfer.ts';

import {
  clearCheckoutLanguageTransfer,
  type CheckoutTransferStorage
} from './checkout-language-transfer-storage.ts';

export type ConditionalCleanupResult =
  | 'removed'
  | 'missing'
  | 'replaced'
  | 'storage-error';

export function clearMatchingCheckoutTransfer(
  storage: CheckoutTransferStorage,
  expected: string
): ConditionalCleanupResult {
  try {
    const current = storage.getItem(
      CHECKOUT_LANGUAGE_TRANSFER_KEY
    );

    if (current === null) {
      return 'missing';
    }

    if (current !== expected) {
      return 'replaced';
    }

    return clearCheckoutLanguageTransfer(storage)
      ? 'removed'
      : 'storage-error';
  } catch {
    return 'storage-error';
  }
}

export function getCheckoutTransferRemainingTime(
  raw: string,
  now = Date.now()
): number {
  try {
    if (
      !Number.isSafeInteger(now) ||
      now < 0 ||
      raw.length > 250000
    ) {
      return 0;
    }

    const transfer = JSON.parse(raw);

    if (
      !transfer ||
      typeof transfer !== 'object' ||
      Array.isArray(transfer) ||
      transfer.version !== 1 ||
      !Number.isSafeInteger(transfer.createdAt) ||
      transfer.createdAt < 0 ||
      transfer.createdAt > now
    ) {
      return 0;
    }

    return Math.max(
      0,
      CHECKOUT_LANGUAGE_TRANSFER_TTL_MS -
        (now - transfer.createdAt)
    );
  } catch {
    return 0;
  }
}

export interface CheckoutTransferLifecycle {
  track(event: Event): void;
}

export function createCheckoutTransferLifecycle(
  browser: Window,
  onCleanupFailure: () => void = () => {}
): CheckoutTransferLifecycle {
  let tracked: string | null = null;
  let generation = 0;
  let expiryTimer: number | undefined;
  let cancellationTimer: number | undefined;
  let retryTimer: number | undefined;

  let cleanupPending = false;
  let retryCount = 0;
  let warningIssued = false;

  const retryDelay = 1000;
  const maxRetries = 5;

  function stopTimers(): void {
    if (retryTimer !== undefined) {
      browser.clearTimeout(retryTimer);
      retryTimer = undefined;
    }

    if (expiryTimer !== undefined) {
      browser.clearTimeout(expiryTimer);
      expiryTimer = undefined;
    }

    if (cancellationTimer !== undefined) {
      browser.clearTimeout(cancellationTimer);
      cancellationTimer = undefined;
    }
  }

  function forget(): void {
    stopTimers();
    tracked = null;
    cleanupPending = false;
    retryCount = 0;
    warningIssued = false;
    generation++;
  }

  function cleanup(): void {
    if (tracked === null) return;

    cleanupPending = true;

    stopTimers();

    let result: ConditionalCleanupResult;

    try {
      result = clearMatchingCheckoutTransfer(
        browser.sessionStorage,
        tracked
      );
    } catch {
      result = 'storage-error';
    }

    if (result === 'storage-error') {
      if (!warningIssued) {
        warningIssued = true;
        onCleanupFailure();
      }

      if (retryCount < maxRetries) {
        retryCount++;

        const currentGeneration = generation;

        retryTimer = browser.setTimeout(() => {
          retryTimer = undefined;

          if (generation === currentGeneration) {
            cleanup();
          }
        }, retryDelay);
      }

      return;
    }

    forget();
  }

  function checkExpiry(): void {
    if (tracked === null) return;

    if (cleanupPending) {
      cleanup();
      return;
    }

    const remaining =
      getCheckoutTransferRemainingTime(tracked);

    if (remaining === 0) {
      cleanup();
      return;
    }

    if (expiryTimer !== undefined) {
      browser.clearTimeout(expiryTimer);
    }

    expiryTimer = browser.setTimeout(
      checkExpiry,
      remaining
    );
  }

  browser.addEventListener('pagehide', () => {
    // A valid transfer must survive departure
    // so the destination can consume it.
    stopTimers();
  });

  browser.addEventListener('pageshow', event => {
    if (event.persisted) {
      // The old source document has been restored.
      // Its pending transfer must not be replayed.
      cleanup();
    }
  });

  browser.document.addEventListener(
    'visibilitychange',
    () => {
      if (
        browser.document.visibilityState === 'visible'
      ) {
        checkExpiry();
      }
    }
  );

  return {
    track(event: Event): void {
      forget();

      tracked = browser.sessionStorage.getItem(
        CHECKOUT_LANGUAGE_TRANSFER_KEY
      );

      if (tracked === null) {
        throw new Error(
          'Stored checkout transfer is unavailable.'
        );
      }

      const currentGeneration = generation;

      cancellationTimer = browser.setTimeout(() => {
        cancellationTimer = undefined;

        if (
          generation === currentGeneration &&
          event.defaultPrevented
        ) {
          cleanup();
        }
      }, 0);

      checkExpiry();
    }
  };
}
