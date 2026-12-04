import { isValidExperienceId } from './experience-id.ts';

export const CHECKOUT_STORAGE_KEY =
  "vh-checkout-selection";

export interface CheckoutSelection {
  version: 1;
  tourId: string;
  mode: "private" | "shared";
  date: string;
  departure: string | null;
  participants: {
    adults: number;
    children: number;
    infants: number;
  };
  currency: "EUR" | "USD" | "GBP";
  createdAt: string;
}

export function parseCheckoutSelection(
  raw: string | null
): CheckoutSelection | null {

  if (!raw) return null;

  try {
    const data = JSON.parse(raw);

    if (
      !data ||
      typeof data !== "object" ||
      data.version !== 1
    ) {
      return null;
    }

    if (
      typeof data.tourId !== "string" ||
      !isValidExperienceId(data.tourId)
    ) {
      return null;
    }

    if (
      data.mode !== "private" &&
      data.mode !== "shared"
    ) {
      return null;
    }

    if (
      typeof data.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.date)
    ) {
      return null;
    }

    const date = new Date(
      `${data.date}T00:00:00Z`
    );

    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== data.date
    ) {
      return null;
    }

    if (
      data.departure !== null &&
      (
        typeof data.departure !== "string" ||
        !data.departure.trim() ||
        data.departure.length > 100 ||
        /[\p{Cc}<>]/u.test(data.departure)
      )
    ) {
      return null;
    }

    const guests = data.participants;

    if (!guests || typeof guests !== "object") {
      return null;
    }

    const counts = [
      guests.adults,
      guests.children,
      guests.infants
    ];

    if (
      !counts.every(
        count =>
          Number.isSafeInteger(count) &&
          count >= 0
      ) ||
      guests.adults < 1 ||
      !Number.isSafeInteger(
        counts.reduce((sum, count) => sum + count, 0)
      )
    ) {
      return null;
    }

    if (
      !["EUR", "USD", "GBP"].includes(data.currency)
    ) {
      return null;
    }

    if (
      typeof data.createdAt !== "string" ||
      !Number.isFinite(Date.parse(data.createdAt))
    ) {
      return null;
    }

    return {
      version: 1,
      tourId: data.tourId,
      mode: data.mode,
      date: data.date,
      departure: data.departure,
      participants: {
        adults: guests.adults,
        children: guests.children,
        infants: guests.infants
      },
      currency: data.currency,
      createdAt: data.createdAt
    };

  } catch {
    return null;
  }
}

export function readCheckoutSelection():
  CheckoutSelection | null {

  try {
    return parseCheckoutSelection(
      sessionStorage.getItem(
        CHECKOUT_STORAGE_KEY
      )
    );
  } catch {
    return null;
  }
}
