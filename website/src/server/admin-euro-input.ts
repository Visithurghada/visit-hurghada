// Staff enter euros, while all ledger and commercial import amounts remain integer cents.
// A separate form field name prevents stale cent-based forms from being reinterpreted.
export function euroToMinor(value: string): number | null {
  const match = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return minor > 0 && minor <= 999_999_999_999 ? minor : null;
}

export function minorToEuro(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

// Preserve the internal cent-based parsers, but never accept old or duplicate money fields
// at the HTTP form boundary. Optional blank fields are used for corrections and non-fixed policies.
export function normalizeEuroForm(form: URLSearchParams, euroField: string, minorField: string, allowBlank = false): URLSearchParams | null {
  if (form.has(minorField) || form.getAll(euroField).length !== 1) return null;
  const value = form.get(euroField)!;
  const minor = euroToMinor(value);
  if (minor === null && !(allowBlank && value === "")) return null;
  const normalized = new URLSearchParams(form);
  normalized.delete(euroField);
  normalized.set(minorField, minor === null ? "" : String(minor));
  return normalized;
}
