import {
  parseCheckoutSelection,
  type CheckoutSelection
} from './checkout-selection.ts';

export const CHECKOUT_LANGUAGE_TRANSFER_KEY =
  'vh-checkout-language-transfer';

export const CHECKOUT_LANGUAGE_TRANSFER_TTL_MS =
  60_000;

export const CHECKOUT_TRANSFER_FIELDS = [
  'customer-first-name',
  'customer-last-name',
  'customer-email',
  'customer-phone',
  'customer-country',
  'customer-special-requests',
  'pickup-zone',
  'pickup-hotel',
  'pickup-room'
] as const;

export type TransferLanguage = 'en' | 'de';

export type CheckoutTransferField =
  typeof CHECKOUT_TRANSFER_FIELDS[number];

export interface CheckoutTransferValues {
  fields: Partial<Record<CheckoutTransferField, string>>;
  paymentPreference: 'online' | 'cash' | null;
  participantAges: string[];
  admissionSelected: boolean;
}

export interface CheckoutLanguageTransfer
  extends CheckoutTransferValues {
  version: 1;
  sourceLanguage: TransferLanguage;
  destinationLanguage: TransferLanguage;
  selectionIdentity: string;
  createdAt: number;
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value);
}

function isLanguage(
  value: unknown
): value is TransferLanguage {
  return value === 'en' || value === 'de';
}

export function getCheckoutSelectionIdentity(
  selection: CheckoutSelection
): string {
  const validated = parseCheckoutSelection(
    JSON.stringify(selection)
  );

  if (!validated) {
    throw new Error('Invalid checkout selection.');
  }

  return JSON.stringify(validated);
}

function sanitizeValues(
  value: unknown
): CheckoutTransferValues | null {
  if (!isRecord(value) || !isRecord(value.fields)) {
    return null;
  }

  const fields: CheckoutTransferValues['fields'] = {};

  for (const key of CHECKOUT_TRANSFER_FIELDS) {
    if (!Object.hasOwn(value.fields, key)) continue;

    const field = value.fields[key];

    if (typeof field !== 'string' || field.length > 10000) {
      return null;
    }

    fields[key] = field;
  }

  const payment = value.paymentPreference;

  if (
    payment !== null &&
    payment !== 'online' &&
    payment !== 'cash'
  ) {
    return null;
  }

  if (
    !Array.isArray(value.participantAges) ||
    value.participantAges.length > 100 ||
    !value.participantAges.every(
      age => typeof age === 'string' &&
        /^(?:\d{1,3})?$/.test(age)
    )
  ) {
    return null;
  }

  if (typeof value.admissionSelected !== 'boolean') {
    return null;
  }

  return {
    fields,
    paymentPreference: payment,
    participantAges: [...value.participantAges],
    admissionSelected: value.admissionSelected
  };
}

export function createCheckoutLanguageTransfer(
  selection: CheckoutSelection,
  sourceLanguage: TransferLanguage,
  destinationLanguage: TransferLanguage,
  values: CheckoutTransferValues,
  now = Date.now()
): CheckoutLanguageTransfer {
  if (
    !isLanguage(sourceLanguage) ||
    !isLanguage(destinationLanguage) ||
    sourceLanguage === destinationLanguage ||
    !Number.isSafeInteger(now) ||
    now < 0
  ) {
    throw new Error('Invalid language transition.');
  }

  const sanitized = sanitizeValues(values);

  if (!sanitized) {
    throw new Error('Invalid checkout transfer values.');
  }

  return {
    version: 1,
    sourceLanguage,
    destinationLanguage,
    selectionIdentity:
      getCheckoutSelectionIdentity(selection),
    createdAt: now,
    ...sanitized
  };
}

export function parseCheckoutLanguageTransfer(
  raw: string | null,
  selection: CheckoutSelection,
  destinationLanguage: TransferLanguage,
  now = Date.now()
): CheckoutLanguageTransfer | null {
  if (
    !raw ||
    raw.length > 250000 ||
    !isLanguage(destinationLanguage) ||
    !Number.isSafeInteger(now) ||
    now < 0
  ) {
    return null;
  }

  try {
    const data: unknown = JSON.parse(raw);

    if (!isRecord(data)) return null;

    if (
      data.version !== 1 ||
      !isLanguage(data.sourceLanguage) ||
      data.destinationLanguage !== destinationLanguage ||
      data.sourceLanguage === destinationLanguage ||
      typeof data.createdAt !== 'number' ||
      !Number.isSafeInteger(data.createdAt) ||
      data.createdAt < 0 ||
      data.createdAt > now ||
      now - data.createdAt >=
        CHECKOUT_LANGUAGE_TRANSFER_TTL_MS ||
      data.selectionIdentity !==
        getCheckoutSelectionIdentity(selection)
    ) {
      return null;
    }

    const values = sanitizeValues(data);

    if (!values) return null;

    return {
      version: 1,
      sourceLanguage: data.sourceLanguage,
      destinationLanguage,
      selectionIdentity: data.selectionIdentity,
      createdAt: data.createdAt,
      ...values
    };
  } catch {
    return null;
  }
}
