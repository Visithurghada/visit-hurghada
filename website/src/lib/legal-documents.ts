import manifest from "../data/legal/manifest.json";
import verification from "../data/legal-verification.json";

export type LegalLanguage = "en" | "de";

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  documentId: string;
  language: LegalLanguage;
  version: string;
  status: string;
  effectiveDate: string | null;
  sections: LegalSection[];
}

const files = import.meta.glob<LegalDocumentContent>(
  "../data/legal/{en,de}/*.json",
  {
    eager: true,
    import: "default"
  }
);

export function getLegalDocuments() {
  return manifest.documents;
}

export function getLegalDocument(
  documentId: string,
  lang: LegalLanguage
) {
  const metadata = manifest.documents.find(
    item => item.id === documentId
  );

  if (!metadata) {
    throw new Error(
      `Unknown legal document: ${documentId}`
    );
  }

  const content =
    files[`../data/legal/${lang}/${documentId}.json`];

  if (!content) {
    throw new Error(
      `Missing legal document: ${lang}/${documentId}`
    );
  }

  if (
    content.documentId !== documentId ||
    content.language !== lang ||
    content.version !== metadata.version ||
    content.status !== metadata.status ||
    content.effectiveDate !== metadata.effectiveDate ||
    !Array.isArray(content.sections) ||
    content.sections.length === 0
  ) {
    throw new Error(
      `Legal metadata mismatch: ${lang}/${documentId}`
    );
  }

  return {
    metadata,
    localized: metadata[lang],
    content
  };
}

export function isLegalDocumentPublished(
  documentId: string
): boolean {

  const document = manifest.documents.find(
    item => item.id === documentId
  );

  if (
    !document ||
    manifest.documentsApproved !== true ||
    verification.reviewCompleted !== true ||
    verification.publicationApproved !== true ||
    document.status !== "published" ||
    !document.effectiveDate
  ) {
    return false;
  }

  const effectiveDate = String(document.effectiveDate);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return false;
  }

  const timestamp = Date.parse(
    `${effectiveDate}T00:00:00Z`
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== effectiveDate ||
    timestamp > Date.now()
  ) {
    return false;
  }

  getLegalDocument(documentId, "en");
  getLegalDocument(documentId, "de");

  return true;
}

export function getLegalRoutes(
  preview = false
) {
  const languages: LegalLanguage[] = ["en", "de"];

  return manifest.documents.flatMap(document => {

    if (
      !preview &&
      !isLegalDocumentPublished(document.id)
    ) {
      return [];
    }

    return languages.map(lang => {

      const data = getLegalDocument(
        document.id,
        lang
      );

      return {
        lang,
        documentId: document.id,
        path: data.localized.path,
        previewPath:
          `/dev/legal/${lang}/${document.id}/`,
        sections: data.content.sections
      };
    });
  });
}
