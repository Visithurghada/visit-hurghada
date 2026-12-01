export const CURRENCY_STORAGE_KEY = "vh-currency";

export interface CurrencyPreferenceRecord {
  schemaVersion: 1;
  currency: string;
  createdAt: string;
  expiresAt: string;
}

export function createCurrencyPreference(
  currency: string,
  supportedCurrencies: string[],
  consentExpiresAt: string,
  now = new Date()
): CurrencyPreferenceRecord {

  if (!supportedCurrencies.includes(currency)) {
    throw new Error("Unsupported currency");
  }

  const created = now.getTime();
  const consentExpiry = Date.parse(consentExpiresAt);

  if (
    !Number.isFinite(created) ||
    !Number.isFinite(consentExpiry) ||
    consentExpiry <= created
  ) {
    throw new Error("Invalid consent expiry");
  }

  const maximumExpiry = new Date(created);

  const day = maximumExpiry.getUTCDate();

  maximumExpiry.setUTCDate(1);
  maximumExpiry.setUTCFullYear(
    maximumExpiry.getUTCFullYear() + 1
  );

  const lastDay = new Date(Date.UTC(
    maximumExpiry.getUTCFullYear(),
    maximumExpiry.getUTCMonth() + 1,
    0
  )).getUTCDate();

  maximumExpiry.setUTCDate(
    Math.min(day, lastDay)
  );

  const expiresAt = new Date(
    Math.min(
      maximumExpiry.getTime(),
      consentExpiry
    )
  );

  return {
    schemaVersion: 1,
    currency,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString()
  };
}

export function readCurrencyPreference(
  raw: string | null,
  supportedCurrencies: string[],
  consentAllowed: boolean,
  consentExpiresAt: string | null,
  now = new Date()
): CurrencyPreferenceRecord | null {

  if (
    !consentAllowed ||
    !consentExpiresAt ||
    !raw
  ) {
    return null;
  }

  try {

    const record = JSON.parse(raw);

    if (
      !record ||
      record.schemaVersion !== 1 ||
      typeof record.currency !== "string" ||
      !supportedCurrencies.includes(record.currency) ||
      typeof record.createdAt !== "string" ||
      typeof record.expiresAt !== "string"
    ) {
      return null;
    }

    const created = Date.parse(record.createdAt);
    const expires = Date.parse(record.expiresAt);
    const consentExpiry = Date.parse(consentExpiresAt);
    const current = now.getTime();

    if (
      !Number.isFinite(created) ||
      !Number.isFinite(expires) ||
      !Number.isFinite(consentExpiry) ||
      !Number.isFinite(current) ||
      created > current ||
      expires <= current ||
      expires <= created ||
      expires > consentExpiry
    ) {
      return null;
    }

    const maximum = createCurrencyPreference(
      record.currency,
      supportedCurrencies,
      consentExpiresAt,
      new Date(created)
    );

    if (
      expires > Date.parse(maximum.expiresAt)
    ) {
      return null;
    }

    return {
      schemaVersion: 1,
      currency: record.currency,
      createdAt: new Date(created).toISOString(),
      expiresAt: new Date(expires).toISOString()
    };

  } catch {
    return null;
  }
}
