import type { APIRoute } from "astro";
import checkout from "../data/checkout-config.json";
import fingerprints from "../data/legal/fingerprints.json";
import { checkoutDependencies } from "../lib/checkout-dependencies";
import { getLegalDocuments, isLegalDocumentPublished } from "../lib/legal-documents";
import { getPublicCategoryRoute } from "../i18n/category-routes.mjs";
import { getLocalizedExperience } from "../i18n/experience-registry";
import { isSupportedLanguage } from "../i18n/config";
import type { BookingSubmission } from "./booking-request-intake";
import type { BookingRequestDependencies } from "../lib/booking-request";
import { createBookingRequestHandler } from "./booking-request-http";
import { connectBookingDatabase } from "./booking-database";
import { createBookingRequestStore } from "./booking-request-store";

const dependencies = {
  draft: checkoutDependencies,
  legalPolicy: checkout.legalAcceptance,
  fingerprints
} as unknown as BookingRequestDependencies;

let handler: ReturnType<typeof createBookingRequestHandler> | undefined;
const clients = new Map<string, number>();
let windowEnds = 0;

function withinLimit(client: string) {
  const now = Date.now();
  if (now >= windowEnds) {
    clients.clear();
    windowEnds = now + 60_000;
  }
  if (!clients.has(client) && clients.size >= 4096) return false;
  const count = clients.get(client) ?? 0;
  if (count >= 10) return false;
  clients.set(client, count + 1);
  return true;
}

function productAvailable(input: BookingSubmission) {
  if (input.product === "transfer") {
    return checkout.privateTransferRequestsEnabled && isSupportedLanguage(input.language)
      && getPublicCategoryRoute("transfers", input.language) !== null;
  }

  const language = input.draft?.language;
  const id = input.draft?.experience?.tourId;
  return isSupportedLanguage(language) && typeof id === "string"
    && Boolean(getLocalizedExperience(id, language)?.publicPathname);
}

export const prerender = false;
export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const origin = process.env.BOOKING_SITE_ORIGIN;
    const requiredDocuments = getLegalDocuments().filter(document =>
      Object.hasOwn(checkout.legalAcceptance.documents, document.id)
    );
    if (
      !origin || new URL(origin).origin !== origin ||
      !checkout.checkoutEnabled || !checkout.legalAcceptance.submissionEnabled ||
      requiredDocuments.length !== Object.keys(checkout.legalAcceptance.documents).length ||
      requiredDocuments.some(document => !isLegalDocumentPublished(document.id))
    ) {
      throw new Error("Booking submission is disabled");
    }

    handler ??= createBookingRequestHandler(
      dependencies, origin, createBookingRequestStore(connectBookingDatabase()), withinLimit, undefined, productAvailable
    );
    return await handler(request, clientAddress);
  } catch {
    return Response.json({ status: "unavailable" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
};
