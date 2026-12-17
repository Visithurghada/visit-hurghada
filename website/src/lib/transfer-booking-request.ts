import type { BookingLanguage, CustomerDetails, PaymentPreference } from "./booking-draft.ts";
import { normalizeRequiredBookingContact } from "./booking-draft.ts";
import { convertPrice } from "./currency.ts";
import { validateLegalAcceptance, type LegalAcceptanceInput } from "./legal-acceptance.ts";
import type { BookingRequestDependencies, ReviewedBookingPrice } from "./booking-request.ts";
import { quotePrivateTransfer, type TransferSelection } from "./private-transfers.ts";

export interface TransferBookingRequestInput {
  product: "transfer";
  transfer: TransferSelection;
  customer: CustomerDetails;
  language: BookingLanguage;
  currency: string;
  reviewedPrice: ReviewedBookingPrice;
  paymentPreference: PaymentPreference;
  legal: LegalAcceptanceInput;
}

export function validateTransferBookingRequest(
  dependencies: BookingRequestDependencies,
  input: TransferBookingRequestInput,
  now: Date
) {
  const policy = dependencies.draft.checkout;
  const customer = normalizeRequiredBookingContact(input.customer);
  const payment = input.paymentPreference;
  if (!input.transfer || !customer || !policy.customer.guestCheckoutEnabled
    || input.language !== input.legal?.language
    || !policy.currency.paymentCurrencies.includes(input.currency)
    || !(payment === "cash" && policy.payment.cash.enabled && policy.payment.cash.collectOnExperienceDay
      || payment === "online" && policy.payment.online.enabled && policy.payment.online.collectAfterApproval)) {
    return null;
  }

  const quote = quotePrivateTransfer(input.transfer, undefined, now);
  if (quote.status !== "priced") return null;
  const converted = convertPrice(quote.totalCents / 100, input.currency);
  if (converted.fallback) return null;
  const legal = validateLegalAcceptance(dependencies.legalPolicy, dependencies.fingerprints, input.legal, { now });
  if (!legal.valid || legal.status !== "verified") return null;

  // Copy validated fields only, excluding any client-supplied amounts or extra metadata.
  const leg = ({ dateTime, pickup, dropoff, flightNumber }: TransferSelection["outbound"]) => ({
    dateTime, pickup: pickup.trim(), dropoff: dropoff.trim(),
    ...(flightNumber ? { flightNumber: flightNumber.trim() } : {})
  });
  const { from, to, vehicle, trip, passengers, suitcases, outbound, returning, extras } = input.transfer;
  return {
    product: "transfer" as const,
    draft: {
      transfer: {
        from, to, vehicle, trip, passengers, suitcases,
        outbound: leg(outbound),
        ...(returning ? { returning: leg(returning) } : {}),
        extras: [...(extras ?? [])].sort()
      },
      customer,
      language: input.language,
      currency: input.currency,
      paymentPreference: payment
    },
    quotation: { ...quote, convertedTotal: converted.amount, requestedCurrency: converted.currency },
    legalAcceptance: legal.entries
  };
}
