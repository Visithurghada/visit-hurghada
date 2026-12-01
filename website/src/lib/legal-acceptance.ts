export type LegalLanguage = "en" | "de";

export type RequiredDocument =
  | "terms"
  | "privacy"
  | "cancellation";

export type LegalAction =
  | "accept"
  | "acknowledge"
  | "display";

export interface LegalFingerprint {
  documentId: string;
  language: LegalLanguage;
  version: string;
  status: string;
  effectiveDate: string | null;
  published: boolean;
  contentHash: string;
}

export interface LegalFingerprintRegistry {
  schemaVersion: number;
  algorithm: string;
  documentsApproved: boolean;
  documents: Record<
    string,
    Record<LegalLanguage, LegalFingerprint>
  >;
}

export interface LegalAcceptancePolicy {
  version: string;
  required: boolean;
  requirePublishedDocuments: boolean;
  requireCurrentDocumentVersions: boolean;
  recordDocumentContentHash: boolean;
  serverValidationRequired: boolean;
  serverTimestampRequired: boolean;
  permanentRecordRequired: boolean;
  preselectedCheckboxesAllowed: boolean;
  allowDraftAcceptanceForSubmission: boolean;
  submissionEnabled: boolean;
  documents: Record<
    RequiredDocument,
    {
      required: boolean;
      action: LegalAction;
    }
  >;
}

export interface LegalAcceptanceEntry {
  documentId: RequiredDocument;
  language: LegalLanguage;
  version: string;
  effectiveDate: string | null;
  contentHash: string;
  action: LegalAction;
  confirmed: boolean;
}

export interface LegalAcceptanceInput {
  language: LegalLanguage;
  entries: LegalAcceptanceEntry[];
}

export interface LegalAcceptanceResult {
  valid: boolean;
  status: "invalid" | "preview-only" | "verified";
  errors: string[];
  entries: LegalAcceptanceEntry[];
  serverValidationRequired: true;
  serverTimestampRequired: true;
  permanentRecordRequired: true;
  canSubmit: false;
  canReserve: false;
  canPay: false;
}

const requiredDocuments: RequiredDocument[] = [
  "terms",
  "privacy",
  "cancellation"
];

const requiredActions: Record<
  RequiredDocument,
  LegalAction
> = {
  terms: "accept",
  privacy: "acknowledge",
  cancellation: "display"
};

function validHash(value: unknown): boolean {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value)
  );
}

function effectiveDateValid(
  value: unknown,
  now: Date
): boolean {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00Z`
  );

  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10)
      === value &&
    timestamp <= now.getTime()
  );
}

export function validateLegalAcceptance(
  policy: LegalAcceptancePolicy,
  registry: LegalFingerprintRegistry,
  input: LegalAcceptanceInput,
  options: {
    preview?: boolean;
    now?: Date;
  } = {}
): LegalAcceptanceResult {

  const errors: string[] = [];

  const result: LegalAcceptanceResult = {
    valid: false,
    status: "invalid",
    errors,
    entries: [],
    serverValidationRequired: true,
    serverTimestampRequired: true,
    permanentRecordRequired: true,
    canSubmit: false,
    canReserve: false,
    canPay: false
  };

  const now = options.now ?? new Date();
  const preview = options.preview === true;

  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  ) {
    errors.push("invalid_validation_date");
    return result;
  }

  if (
    !policy ||
    policy.required !== true ||
    policy.requirePublishedDocuments !== true ||
    policy.requireCurrentDocumentVersions !== true ||
    policy.recordDocumentContentHash !== true ||
    policy.serverValidationRequired !== true ||
    policy.serverTimestampRequired !== true ||
    policy.permanentRecordRequired !== true ||
    policy.preselectedCheckboxesAllowed !== false ||
    policy.allowDraftAcceptanceForSubmission !== false ||
    !policy.documents
  ) {
    errors.push("invalid_legal_policy");
    return result;
  }

  if (
    !registry ||
    registry.schemaVersion !== 1 ||
    registry.algorithm !== "SHA-256" ||
    typeof registry.documentsApproved !== "boolean" ||
    !registry.documents
  ) {
    errors.push("invalid_fingerprint_registry");
    return result;
  }

  if (
    !input ||
    !["en", "de"].includes(input.language) ||
    !Array.isArray(input.entries)
  ) {
    errors.push("invalid_acceptance_input");
    return result;
  }

  const seen = new Set<string>();

  for (const entry of input.entries) {

    if (
      !entry ||
      !requiredDocuments.includes(entry.documentId)
    ) {
      errors.push("unknown_document");
      continue;
    }

    if (seen.has(entry.documentId)) {
      errors.push(`duplicate_document:${entry.documentId}`);
    }

    seen.add(entry.documentId);
  }

  const normalized: LegalAcceptanceEntry[] = [];

  let allPublished =
    registry.documentsApproved === true;

  for (const documentId of requiredDocuments) {

    const requirement = policy.documents[documentId];

    if (
      !requirement ||
      requirement.required !== true ||
      requirement.action !== requiredActions[documentId]
    ) {
      errors.push(`invalid_requirement:${documentId}`);
      continue;
    }

    const fingerprint =
      registry.documents[documentId]?.[input.language];

    if (
      !fingerprint ||
      fingerprint.documentId !== documentId ||
      fingerprint.language !== input.language ||
      typeof fingerprint.version !== "string" ||
      !fingerprint.version.trim() ||
      !validHash(fingerprint.contentHash) ||
      typeof fingerprint.published !== "boolean"
    ) {
      errors.push(`invalid_fingerprint:${documentId}`);
      continue;
    }

    const published =
      registry.documentsApproved === true &&
      fingerprint.published === true &&
      fingerprint.status === "published" &&
      effectiveDateValid(
        fingerprint.effectiveDate,
        now
      );

    if (!published) {

      allPublished = false;

      const validDraft =
        fingerprint.status === "draft" &&
        fingerprint.published === false &&
        fingerprint.effectiveDate === null;

      if (!preview || !validDraft) {
        errors.push(`document_not_published:${documentId}`);
      }
    }

    const entry = input.entries.find(
      item => item?.documentId === documentId
    );

    if (!entry) {
      errors.push(`missing_document:${documentId}`);
      continue;
    }

    if (entry.language !== input.language) {
      errors.push(`language_mismatch:${documentId}`);
    }

    if (entry.version !== fingerprint.version) {
      errors.push(`version_mismatch:${documentId}`);
    }

    if (
      !validHash(entry.contentHash) ||
      entry.contentHash !== fingerprint.contentHash
    ) {
      errors.push(`fingerprint_mismatch:${documentId}`);
    }

    if (
      entry.effectiveDate !== fingerprint.effectiveDate
    ) {
      errors.push(`effective_date_mismatch:${documentId}`);
    }

    if (entry.action !== requirement.action) {
      errors.push(`invalid_action:${documentId}`);
    }

    if (entry.confirmed !== true) {
      errors.push(`confirmation_required:${documentId}`);
    }

    normalized.push({
      documentId,
      language: input.language,
      version: fingerprint.version,
      effectiveDate: fingerprint.effectiveDate,
      contentHash: fingerprint.contentHash,
      action: requirement.action,
      confirmed: true
    });
  }

  if (errors.length > 0) {
    return result;
  }

  return {
    ...result,
    valid: true,
    status:
      preview || !allPublished
        ? "preview-only"
        : "verified",
    entries: normalized
  };
}
