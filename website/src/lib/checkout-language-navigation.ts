import type {
  TransferLanguage
} from './checkout-language-transfer.ts';

import {
  CHECKOUT_STORAGE_KEY, readCheckoutSelection
} from './checkout-selection.ts';

import {
  captureCheckoutTransferFields
} from './checkout-language-transfer-fields.ts';

import {
  storeCheckoutLanguageTransfer,
  clearCheckoutLanguageTransfer
} from './checkout-language-transfer-storage.ts';

import {
  createCheckoutTransferLifecycle
} from './checkout-language-transfer-lifecycle.ts';

export interface CheckoutLanguageTransition {
  sourceLanguage: TransferLanguage;
  destinationLanguage: TransferLanguage;
  destinationPath: string;
}

export interface CheckoutNavigationIntent {
  marked: boolean;
  href: string;
  target: string;
  download: boolean;
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}

export function getCheckoutPathLanguage(
  pathname: string
): TransferLanguage | null {
  if (
    pathname === '/en/checkout/' ||
    pathname === '/en/checkout'
  ) {
    return 'en';
  }

  if (
    pathname === '/de/checkout/' ||
    pathname === '/de/checkout'
  ) {
    return 'de';
  }

  return null;
}

export function resolveCheckoutLanguageTransition(
  currentUrl: string,
  intent: CheckoutNavigationIntent
): CheckoutLanguageTransition | null {
  if (
    intent.marked !== true ||
    intent.download ||
    intent.defaultPrevented ||
    intent.button !== 0 ||
    intent.ctrlKey ||
    intent.metaKey ||
    intent.shiftKey ||
    intent.altKey
  ) {
    return null;
  }

  const target = intent.target.toLowerCase();

  if (target !== '' && target !== '_self') {
    return null;
  }

  if (!intent.href.trim()) {
    return null;
  }

  try {
    const source = new URL(currentUrl);

    if (
      source.protocol !== 'https:' &&
      source.protocol !== 'http:'
    ) {
      return null;
    }

    const destination = new URL(
      intent.href,
      source
    );

    if (
      source.origin !== destination.origin ||
      destination.username ||
      destination.password ||
      destination.search ||
      destination.hash
    ) {
      return null;
    }

    const sourceLanguage =
      getCheckoutPathLanguage(source.pathname);

    const destinationLanguage =
      getCheckoutPathLanguage(
        destination.pathname
      );

    if (
      !sourceLanguage ||
      !destinationLanguage ||
      sourceLanguage === destinationLanguage
    ) {
      return null;
    }

    return {
      sourceLanguage,
      destinationLanguage,
      destinationPath:
        `/${destinationLanguage}/checkout/`
    };
  } catch {
    return null;
  }
}

export function renderCheckoutNavigationWarning(
  language: TransferLanguage
): void {
  const main = document.querySelector('main');

  if (!main) return;

  const id = 'checkout-language-navigation-warning';

  let notice = document.getElementById(id);

  if (!notice) {
    notice = document.createElement('p');
    notice.id = id;
    notice.setAttribute('role', 'alert');
    notice.setAttribute('tabindex', '-1');

    main.prepend(notice);
  }

  notice.textContent = language === 'de'
    ? 'Die Sprache konnte nicht sicher gewechselt werden. Deine Angaben bleiben auf dieser Seite erhalten. Bitte versuche es erneut.'
    : 'The language could not be changed safely. Your details remain on this page. Please try again.';

  Object.assign(notice.style, {
    padding: '14px 16px',
    margin: '12px 0',
    border: '1px solid currentColor',
    borderRadius: '8px',
    fontSize: '14px',
    lineHeight: '1.5'
  });

  notice.focus();
}

const initializedDocuments = new WeakSet<Document>();

export function initializeCheckoutLanguageNavigation(
  development = false
): void {
  if (
    !getCheckoutPathLanguage(
      window.location.pathname
    ) ||
    initializedDocuments.has(document)
  ) {
    return;
  }

  initializedDocuments.add(document);

  const lifecycle = createCheckoutTransferLifecycle(
    window,
    () => {
      const language = getCheckoutPathLanguage(
        window.location.pathname
      );

      if (language) {
        renderCheckoutNavigationWarning(language);
      }
    }
  );

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) {
      return;
    }

    const anchor = event.target.closest(
      'a[data-checkout-language-switch]'
    );

    if (!(anchor instanceof HTMLAnchorElement)) {
      return;
    }

    const transition =
      resolveCheckoutLanguageTransition(
        window.location.href,
        {
          marked: true,
          href: anchor.getAttribute('href')?.trim()
              ? anchor.href
              : '',
          target:
            anchor.getAttribute('target') ??
            document.querySelector('base[target]')
              ?.getAttribute('target') ??
            '',
          download: anchor.hasAttribute('download'),
          button: event.button,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented
        }
      );

    if (!transition) return;

    try {
      // Detect inaccessible storage before reading
      // the selection through its tolerant reader.
      const storage = window.sessionStorage;

      storage.getItem(CHECKOUT_STORAGE_KEY);

      const selection = readCheckoutSelection();

      if (!selection) {
        return;
      }

      const values = captureCheckoutTransferFields(
        document,
        development === true
      );

      const result = storeCheckoutLanguageTransfer(
        storage,
        selection,
        transition.sourceLanguage,
        transition.destinationLanguage,
        values
      );

      if (result.status !== 'stored') {
        event.preventDefault();

        renderCheckoutNavigationWarning(
          transition.sourceLanguage
        );

        return;
      }

      lifecycle.track(event);

      document.getElementById(
        'checkout-language-navigation-warning'
      )?.remove();

      // Allow the anchor's native navigation.
      // Do not submit a booking or payment.
    } catch {
      event.preventDefault();

      try {
        clearCheckoutLanguageTransfer(
          window.sessionStorage
        );
      } catch {
        // Storage is inaccessible. Navigation remains blocked.
      }

      renderCheckoutNavigationWarning(
        transition.sourceLanguage
      );
    }
  });
}
