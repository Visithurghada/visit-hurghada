import {
  readCheckoutSelection
} from './checkout-selection.ts';

import {
  consumeCheckoutLanguageTransfer
} from './checkout-language-transfer-storage.ts';

import {
  restoreCheckoutTransferFields,
  type CheckoutFieldRestoreResult
} from './checkout-language-transfer-fields.ts';

import type {
  TransferLanguage
} from './checkout-language-transfer.ts';

export type CheckoutRestorationResult =
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'storage-error' }
  | { status: 'restoration-error' }
  | {
      status: 'restored' | 'partial';
      fields: CheckoutFieldRestoreResult;
    };

export function restoreCheckoutLanguageState(
  language: TransferLanguage,
  development = false
): CheckoutRestorationResult {
  try {
    const selection = readCheckoutSelection();

    const result = consumeCheckoutLanguageTransfer(
      window.sessionStorage,
      selection,
      language
    );

    if (result.status !== 'restored') {
      return { status: result.status };
    }

    try {
      const fields = restoreCheckoutTransferFields(
        document,
        result.transfer,
        development
      );

      return {
        status: fields.complete
          ? 'restored'
          : 'partial',
        fields
      };
    } catch {
      return { status: 'restoration-error' };
    }
  } catch {
    return { status: 'storage-error' };
  }
}

export function renderCheckoutRestorationNotice(
  result: CheckoutRestorationResult,
  language: TransferLanguage
): void {
  if (
    result.status === 'missing' ||
    result.status === 'restored'
  ) {
    return;
  }

  const main = document.querySelector('main');

  if (!main) return;

  const id = 'checkout-language-restoration-notice';

  let notice = document.getElementById(id);

  if (!notice) {
    notice = document.createElement('p');
    notice.id = id;
    notice.setAttribute('role', 'alert');

    main.prepend(notice);
  }

  notice.textContent = language === 'de'
    ? 'Deine Angaben konnten nicht vollständig wiederhergestellt werden. Bitte überprüfe deine Buchungsdaten und ergänze fehlende Angaben.'
    : 'Your details could not be fully restored. Please review your booking information and complete any missing fields.';

  Object.assign(notice.style, {
    padding: '14px 16px',
    margin: '12px 0',
    border: '1px solid currentColor',
    borderRadius: '8px',
    fontSize: '14px',
    lineHeight: '1.5'
  });
}
