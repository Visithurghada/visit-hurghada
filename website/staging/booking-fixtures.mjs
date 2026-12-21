import { checkoutDependencies } from "../src/lib/checkout-dependencies.ts";
import fingerprints from "../src/data/legal/fingerprints.json" with { type: "json" };
import { calculateCheckout } from "../src/lib/booking-checkout.ts";
import { getReviewedExperiencePrice } from "../src/lib/booking-request.ts";
import { getReviewedTransferPrice, quotePrivateTransfer } from "../src/lib/private-transfers.ts";

const documents = [["terms", "accept"], ["privacy", "acknowledge"], ["cancellation", "display"]];
export const fixtureDependencies = structuredClone({
  draft: checkoutDependencies, legalPolicy: checkoutDependencies.checkout.legalAcceptance, fingerprints
});
fixtureDependencies.draft.checkout.checkoutEnabled = true;
fixtureDependencies.legalPolicy.submissionEnabled = true;
fixtureDependencies.fingerprints.documentsApproved = true;
for (const [id] of documents) {
  for (const language of ["en", "de"]) {
    Object.assign(fixtureDependencies.fingerprints.documents[id][language],
      { effectiveDate: "2020-01-01", published: true, status: "published" });
  }
}

const customer = { firstName: "Synthetic", lastName: "Guest", email: "guest@example.test", phone: "+49 170 1234567" };

export function fixtureOnly(input) {
  const guest = input.product === "experience" ? input.draft?.customer : input.customer;
  return !!guest && Object.keys(guest).length === Object.keys(customer).length &&
    Object.entries(customer).every(([key, value]) => guest[key] === value);
}

export function bookingFixture(kind, language, now = new Date(), options = {}) {
  const travelDay = new Date(now.getTime() + 7 * 86400000);
  while (travelDay.getUTCDay() !== 1) travelDay.setUTCDate(travelDay.getUTCDate() + 1);
  const day = options.day ?? travelDay.toISOString().slice(0, 10);
  const legal = {
    language,
    entries: documents.map(([documentId, action]) => ({
      ...fixtureDependencies.fingerprints.documents[documentId][language],
      documentId, language, action, confirmed: true
    }))
  };

  if (kind === "activity" || kind === "excursion") {
    const activity = kind === "activity";
    const experience = {
      tourId: activity ? "11809" : "3072", mode: "shared", date: day, departure: activity ? "09:00" : "05:00",
      participants: { adults: 2, children: 0, infants: 0 }, pickupZoneId: activity ? "hurghada" : "el-gouna",
      currency: "EUR", extras: []
    };
    return {
      product: "experience", legal,
      reviewedPrice: getReviewedExperiencePrice(calculateCheckout(fixtureDependencies.draft, experience, now)),
      draft: {
        language, customer, accommodation: { hotelName: "Example Hotel", roomNumber: "" },
        paymentPreference: "cash", termsAccepted: true, privacyAcknowledged: true, experience
      }
    };
  }

  const transfer = {
    from: "airport", to: options.destination ?? "hurghada", trip: kind, vehicle: "sedan", passengers: 2, suitcases: 1,
    outbound: { dateTime: day + "T13:00", pickup: "Airport terminal", dropoff: "Example Hotel", flightNumber: "EX123" },
    ...(kind === "round-trip" && {
      returning: { dateTime: day + "T19:00", pickup: "Example Hotel", dropoff: "Airport terminal", flightNumber: "EX456" }
    })
  };
  const quote = quotePrivateTransfer(transfer, undefined, now);
  if (quote.status !== "priced") throw new Error("Cannot price the synthetic transfer fixture");
  return {
    product: "transfer", language, legal, currency: "EUR", paymentPreference: "cash", customer, transfer,
    reviewedPrice: getReviewedTransferPrice(quote.totalCents, "EUR", quote.totalCents / 100)
  };
}
