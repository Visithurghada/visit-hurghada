// Commercial drafts and supplier costs keep the existing integer minor-unit storage.
const maxMinor = 999_999_999_999_999;
const currencies = new Set(Intl.supportedValuesOf("currency"));

export function currencyDigits(currency: string): number | null {
  if (!currencies.has(currency)) return null;
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? null;
}

export function commercialAmountToMinor(value: string, currency: string): number | null {
  const digits = currencyDigits(currency);
  if (digits === null) return null;
  const match = /^(\d{1,15})(?:[.,](\d{1,3}))?$/.exec(value);
  if (!match || (match[2]?.length ?? 0) > digits) return null;
  // Concatenate digits, never multiply a parsed decimal or round a submitted amount.
  const minor = Number(match[1] + (match[2] ?? "").padEnd(digits, "0"));
  return Number.isSafeInteger(minor) && minor <= maxMinor ? minor : null;
}

export function commercialMinorToAmount(minor: number, currency: string): string {
  const digits = currencyDigits(currency);
  if (digits === null || !Number.isSafeInteger(minor) || minor < 0 || minor > maxMinor) throw new Error("Invalid commercial amount");
  const value = String(minor).padStart(digits + 1, "0");
  return digits ? value.slice(0, -digits) + "." + value.slice(-digits) : value;
}

export function normalizeCommercialMoneyForm(form: URLSearchParams, majorField: string, minorField: string) {
  if (form.has(minorField) || form.getAll(majorField).length !== 1 || form.getAll("currency").length !== 1) return null;
  const minor = commercialAmountToMinor(form.get(majorField)!, form.get("currency")!);
  if (minor === null) return null;
  const normalized = new URLSearchParams(form);
  normalized.delete(majorField);
  normalized.set(minorField, String(minor));
  return normalized;
}
