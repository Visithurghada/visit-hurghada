export type ConsentCategory =
  | "necessary"
  | "preferences"
  | "marketing"
  | "externalMedia";

export type ConsentAction =
  | "accept-all"
  | "reject-all"
  | "custom";

export interface ConsentPreferences {
  necessary: true;
  preferences: boolean;
  marketing: boolean;
  externalMedia: boolean;
}

export interface ConsentPolicy {
  version: string;
  validityMonths: number;
  enabled: boolean;
  nonEssentialDefault: boolean;
}

export interface ConsentRecord {
  schemaVersion: 1;
  policyVersion: string;
  action: ConsentAction;
  createdAt: string;
  expiresAt: string;
  preferences: ConsentPreferences;
}

export type ConsentStatus =
  | "valid"
  | "missing"
  | "invalid"
  | "expired"
  | "version-mismatch";

export interface ConsentResult {
  status: ConsentStatus;
  record: ConsentRecord | null;
  preferences: ConsentPreferences;
  requiresDecision: boolean;
}

export const CONSENT_STORAGE_KEY = "vh-consent";

export function defaultPreferences(): ConsentPreferences {
  return {
    necessary: true,
    preferences: false,
    marketing: false,
    externalMedia: false
  };
}

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  const parsed = new Date(value);

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString() === value
  );
}

function validPolicy(policy: ConsentPolicy): boolean {
  return (
    typeof policy.version === "string" &&
    policy.version.trim().length > 0 &&
    Number.isInteger(policy.validityMonths) &&
    policy.validityMonths >= 1 &&
    policy.validityMonths <= 12 &&
    typeof policy.enabled === "boolean" &&
    policy.nonEssentialDefault === false
  );
}

function validPreferences(
  value: unknown
): value is ConsentPreferences {
  if (!isObject(value)) {
    return false;
  }

  return (
    value.necessary === true &&
    typeof value.preferences === "boolean" &&
    typeof value.marketing === "boolean" &&
    typeof value.externalMedia === "boolean"
  );
}

export function addConsentMonths(
  date: Date,
  months: number
): Date {
  if (
    !Number.isFinite(date.getTime()) ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > 12
  ) {
    throw new Error("Invalid consent expiry input");
  }

  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();

  result.setUTCDate(1);

  result.setUTCMonth(
    result.getUTCMonth() + months
  );

  const lastDay = new Date(result.getTime());

  lastDay.setUTCMonth(
    lastDay.getUTCMonth() + 1,
    0
  );

  result.setUTCDate(
    Math.min(
      originalDay,
      lastDay.getUTCDate()
    )
  );

  return result;
}

export function createConsentRecord(
  policy: ConsentPolicy,
  action: ConsentAction,
  selection?: Partial<ConsentPreferences>,
  now: Date = new Date()
): ConsentRecord {

  if (!validPolicy(policy)) {
    throw new Error("Invalid consent policy");
  }

  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid consent timestamp");
  }

  const preferences = defaultPreferences();

  switch (action) {

    case "accept-all":
      preferences.preferences = true;
      preferences.marketing = true;
      preferences.externalMedia = true;
      break;

    case "reject-all":
      break;

    case "custom":
      preferences.preferences =
        selection?.preferences === true;

      preferences.marketing =
        selection?.marketing === true;

      preferences.externalMedia =
        selection?.externalMedia === true;
      break;

    default:
      throw new Error("Unsupported consent action");
  }

  return {
    schemaVersion: 1,
    policyVersion: policy.version,
    action,
    createdAt: now.toISOString(),
    expiresAt: addConsentMonths(
      now,
      policy.validityMonths
    ).toISOString(),
    preferences
  };
}

function fallback(
  status: Exclude<ConsentStatus, "valid">
): ConsentResult {
  return {
    status,
    record: null,
    preferences: defaultPreferences(),
    requiresDecision: true
  };
}

export function evaluateConsent(
  input: unknown,
  policy: ConsentPolicy,
  now: Date = new Date()
): ConsentResult {

  if (
    !validPolicy(policy) ||
    !Number.isFinite(now.getTime())
  ) {
    return fallback("invalid");
  }

  if (input === null || input === undefined) {
    return fallback("missing");
  }

  if (!isObject(input)) {
    return fallback("invalid");
  }

  if (
    input.schemaVersion !== 1 ||
    typeof input.policyVersion !== "string" ||
    !isValidDate(input.createdAt) ||
    !isValidDate(input.expiresAt) ||
    !validPreferences(input.preferences)
  ) {
    return fallback("invalid");
  }

  const action = input.action;

  if (
    action !== "accept-all" &&
    action !== "reject-all" &&
    action !== "custom"
  ) {
    return fallback("invalid");
  }

  if (input.policyVersion !== policy.version) {
    return fallback("version-mismatch");
  }

  const created = new Date(input.createdAt);
  const expires = new Date(input.expiresAt);

  if (
    created.getTime() > now.getTime() ||
    expires.getTime() <= created.getTime()
  ) {
    return fallback("invalid");
  }

  const expectedExpiry = addConsentMonths(
    created,
    policy.validityMonths
  );

  if (
    expires.getTime() !== expectedExpiry.getTime()
  ) {
    return fallback("invalid");
  }

  const preferences: ConsentPreferences = {
    necessary: true,
    preferences: input.preferences.preferences,
    marketing: input.preferences.marketing,
    externalMedia: input.preferences.externalMedia
  };

  const optionalValues = [
    preferences.preferences,
    preferences.marketing,
    preferences.externalMedia
  ];

  if (
    action === "accept-all" &&
    !optionalValues.every(Boolean)
  ) {
    return fallback("invalid");
  }

  if (
    action === "reject-all" &&
    optionalValues.some(Boolean)
  ) {
    return fallback("invalid");
  }

  if (now.getTime() >= expires.getTime()) {
    return fallback("expired");
  }

  const record: ConsentRecord = {
    schemaVersion: 1,
    policyVersion: input.policyVersion,
    action,
    createdAt: input.createdAt,
    expiresAt: input.expiresAt,
    preferences
  };

  return {
    status: "valid",
    record,
    preferences: { ...preferences },
    requiresDecision: false
  };
}

export function parseConsent(
  raw: string | null,
  policy: ConsentPolicy,
  now: Date = new Date()
): ConsentResult {

  if (raw === null) {
    return evaluateConsent(null, policy, now);
  }

  try {
    return evaluateConsent(
      JSON.parse(raw),
      policy,
      now
    );
  } catch {
    return fallback("invalid");
  }
}

export function hasConsent(
  category: ConsentCategory,
  input: unknown,
  policy: ConsentPolicy,
  now: Date = new Date()
): boolean {

  if (category === "necessary") {
    return true;
  }

  if (
    category !== "preferences" &&
    category !== "marketing" &&
    category !== "externalMedia"
  ) {
    return false;
  }

  if (policy.enabled !== true) {
    return false;
  }

  const result = evaluateConsent(
    input,
    policy,
    now
  );

  return (
    result.status === "valid" &&
    result.preferences[category] === true
  );
}

export function getRevokedCategories(
  previous: ConsentPreferences,
  next: ConsentPreferences
): ConsentCategory[] {

  const optional: ConsentCategory[] = [
    "preferences",
    "marketing",
    "externalMedia"
  ];

  return optional.filter(
    category =>
      previous[category] === true &&
      next[category] === false
  );
}
