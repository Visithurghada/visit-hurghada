import {
  CHECKOUT_LANGUAGE_TRANSFER_KEY,
  createCheckoutLanguageTransfer,
  parseCheckoutLanguageTransfer,
  type CheckoutLanguageTransfer,
  type CheckoutTransferValues,
  type TransferLanguage
} from './checkout-language-transfer.ts';

import type {
  CheckoutSelection
} from './checkout-selection.ts';

export interface CheckoutTransferStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type TransferWriteResult =
  | { status: 'stored' }
  | { status: 'invalid' }
  | { status: 'storage-error' };

export type TransferConsumeResult =
  | {
      status: 'restored';
      transfer: CheckoutLanguageTransfer;
    }
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'storage-error' };

export function clearCheckoutLanguageTransfer(
  storage: CheckoutTransferStorage
): boolean {
  try {
    storage.removeItem(
      CHECKOUT_LANGUAGE_TRANSFER_KEY
    );

    return storage.getItem(
      CHECKOUT_LANGUAGE_TRANSFER_KEY
    ) === null;
  } catch {
    return false;
  }
}

export function storeCheckoutLanguageTransfer(
  storage: CheckoutTransferStorage,
  selection: CheckoutSelection,
  sourceLanguage: TransferLanguage,
  destinationLanguage: TransferLanguage,
  values: CheckoutTransferValues,
  now = Date.now()
): TransferWriteResult {
  if (!clearCheckoutLanguageTransfer(storage)) {
    return { status: 'storage-error' };
  }

  let raw: string;

  try {
    const transfer = createCheckoutLanguageTransfer(
      selection,
      sourceLanguage,
      destinationLanguage,
      values,
      now
    );

    raw = JSON.stringify(transfer);

    if (!parseCheckoutLanguageTransfer(
      raw,
      selection,
      destinationLanguage,
      now
    )) {
      return { status: 'invalid' };
    }
  } catch {
    return { status: 'invalid' };
  }

  try {
    storage.setItem(
      CHECKOUT_LANGUAGE_TRANSFER_KEY,
      raw
    );

    if (
      storage.getItem(
        CHECKOUT_LANGUAGE_TRANSFER_KEY
      ) !== raw
    ) {
      clearCheckoutLanguageTransfer(storage);
      return { status: 'storage-error' };
    }

    return { status: 'stored' };
  } catch {
    clearCheckoutLanguageTransfer(storage);
    return { status: 'storage-error' };
  }
}

export function consumeCheckoutLanguageTransfer(
  storage: CheckoutTransferStorage,
  selection: CheckoutSelection | null,
  destinationLanguage: TransferLanguage,
  now = Date.now()
): TransferConsumeResult {
  let raw: string | null;

  try {
    raw = storage.getItem(
      CHECKOUT_LANGUAGE_TRANSFER_KEY
    );
  } catch {
    clearCheckoutLanguageTransfer(storage);
    return { status: 'storage-error' };
  }

  if (raw === null) {
    return { status: 'missing' };
  }

  // Never return personal data unless removal succeeds.
  if (!clearCheckoutLanguageTransfer(storage)) {
    return { status: 'storage-error' };
  }

  if (!selection) {
    return { status: 'invalid' };
  }

  const transfer = parseCheckoutLanguageTransfer(
    raw,
    selection,
    destinationLanguage,
    now
  );

  if (!transfer) {
    return { status: 'invalid' };
  }

  return {
    status: 'restored',
    transfer
  };
}
