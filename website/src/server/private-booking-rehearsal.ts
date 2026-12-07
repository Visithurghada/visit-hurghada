import type { Pool } from "mysql2/promise";
import checkout from "../data/checkout-config.json" with { type: "json" };
import fingerprints from "../data/legal/fingerprints.json" with { type: "json" };
import { checkoutDependencies } from "../lib/checkout-dependencies.ts";
import type { LegalFingerprint } from "../lib/legal-acceptance.ts";
import type { CheckoutInput } from "../lib/booking-checkout.ts";
import type { BookingRequestDependencies } from "../lib/booking-request.ts";
import { receiveBookingRequest, type BookingSubmission } from "./booking-request-intake.ts";
import { createBookingRequestStore } from "./booking-request-store.ts";
import { privateRehearsalEnabled, type ReleaseArtifact } from "./private-catalog-releases.ts";
import { applyReleasedExperienceRates } from "./private-catalog-rates.ts";

export async function submitSyntheticReleaseBooking(pool: Pool, version: { id: string; artifact: ReleaseArtifact },
  selection: CheckoutInput, language: "en" | "de", key: string, now = new Date()) {
  if (!privateRehearsalEnabled()) return { status: "unavailable" } as const;

  const source = {
    ...checkoutDependencies,
    checkout: { ...checkout, checkoutEnabled: true } as BookingRequestDependencies["draft"]["checkout"]
  };
  const documents = ["terms", "privacy", "cancellation"] as const;
  const fixture = (documentId: typeof documents[number], language: "en" | "de"): LegalFingerprint => ({
    ...fingerprints.documents[documentId][language],
    documentId, language, effectiveDate: "2020-01-01", published: true, status: "published"
  });
  const dependencies = {
    draft: applyReleasedExperienceRates(version.artifact.rates, selection, source),
    legalPolicy: {
      ...checkout.legalAcceptance as BookingRequestDependencies["legalPolicy"],
      submissionEnabled: true
    },
    fingerprints: {
      schemaVersion: fingerprints.schemaVersion, algorithm: fingerprints.algorithm, documentsApproved: true,
      documents: Object.fromEntries(documents.map(id => [id, { en: fixture(id, "en"), de: fixture(id, "de") }]))
    }
  } satisfies BookingRequestDependencies;
  const submission: BookingSubmission = {
    product: "experience",
    legal: {
      language,
      entries: ([
        ["terms", "accept"], ["privacy", "acknowledge"], ["cancellation", "display"]
      ] as const).map(([documentId, action]) => ({ ...fixture(documentId, language), documentId, action, confirmed: true }))
    },
    draft: {
      language,
      customer: { firstName: "Synthetic", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" },
      accommodation: { hotelName: "Example Hotel", roomNumber: "" },
      paymentPreference: "cash",
      termsAccepted: true,
      privacyAcknowledged: true,
      experience: selection
    }
  };
  const store = createBookingRequestStore(pool);
  return receiveBookingRequest(dependencies, (requestKey, request) => request.product === "experience"
    ? store(requestKey, { ...request, privateCatalogReleaseId: version.id })
    : Promise.resolve({ status: "conflict" }), key, submission, now);
}
