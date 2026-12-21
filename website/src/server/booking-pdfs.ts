import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import PDFDocument from "pdfkit";
import type { PendingBookingRequest } from "./booking-request-intake.ts";
import { bookingTotalMinor, type ManualPayment } from "./manual-payments.ts";
import { paymentLabel, type FlexiblePayment } from "./flexible-manual-payments.ts";
import type { getSyntheticPayment } from "./synthetic-payments.ts";
import { cancelledPaymentNote, liveaboardStatusLabel, type LiveaboardCurrent } from "./liveaboard-current.ts";
import business from "../data/business-config.json" with { type: "json" };

const titles = {
  confirmation: ["Booking confirmation", "Buchungsbestätigung"],
  voucher: ["Travel voucher", "Reisegutschein"],
  "payment-request": ["Payment request", "Zahlungsaufforderung"],
  receipt: ["Payment receipt", "Zahlungsbeleg"],
  "invoice-specimen": ["Invoice specimen", "Musterrechnung"]
} as const;
export type BookingPdfKind = keyof typeof titles;
type Payment = Awaited<ReturnType<typeof getSyntheticPayment>>;
type Language = "en" | "de";

export const isBookingPdfKind = (kind: string): kind is BookingPdfKind => Object.hasOwn(titles, kind);
const localDateTime = (value: string) => value.replace("T", " ");
const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();

export function bookingPdfModel(kind: BookingPdfKind, language: Language, reference: string,
  booking: PendingBookingRequest, payment: Payment, manual: ManualPayment | null = null,
  flexible: FlexiblePayment | null = null, transaction: string | null = null, liveaboard?: LiveaboardCurrent | { original: true }) {
  const de = language === "de";
  const text = (en: string, german: string) => de ? german : en;
  const amount = (minor: number) => new Intl.NumberFormat(de ? "de-DE" : "en-GB",
    { style: "currency", currency: "EUR", currencyDisplay: "code" }).format(minor / 100);
  if (kind === "payment-request" && (!payment || manual || flexible || payment.expired || Number(payment.captured_minor))) return null;
  if (kind === "receipt" && !manual && !flexible?.entries.length && !Number(payment?.captured_minor)) return null;
  const selected = transaction ? flexible?.entries.find(entry => String(entry.event_id) === transaction) : null;
  if (transaction && !selected) return null;
  if (kind === "invoice-specimen" && manual?.scope !== "rehearsal") return null;
  const current = liveaboard && "status" in liveaboard ? liveaboard : undefined;
  const original = liveaboard && "original" in liveaboard;
  const cancelled = current?.status === "cancelled";
  const rows: [string, string][] = [
    [text("Booking reference", "Buchungsnummer"), reference],
    [text("Guest", "Gast"), `${booking.draft.customer.firstName} ${booking.draft.customer.lastName}`]
  ];
  if (current) rows.push([text("Reservation status", "Buchungsstatus"), liveaboardStatusLabel(current.status, language)],
    [text("Assigned cabins", "Zugewiesene Kabinen"), current.cabins.join(", ")]);
  if (original && booking.product === "experience" && booking.liveaboard) {
    rows.push([text("Original cabin allocation", "Ursprüngliche Kabinenzuteilung"), booking.liveaboard.allocations.map(item => item.cabin).join(", ")]);
  }
  const minor = bookingTotalMinor(booking);
  if (!Number.isSafeInteger(minor) || minor < 0) return null;
  if (booking.product === "transfer") {
    const { outbound, returning, passengers, suitcases } = booking.draft.transfer;
    rows.push(
      [text("Product", "Produkt"), text("Private transfer", "Privattransfer")],
      [text("Outbound pickup", "Abholung für die Hinfahrt"), `${localDateTime(outbound.dateTime)} · ${outbound.pickup}`],
      [text("Drop-off", "Ziel"), outbound.dropoff],
      [text("Passengers / suitcases", "Fahrgäste / Koffer"), `${passengers} / ${suitcases}`]
    );
    if (returning) rows.push([text("Return pickup", "Abholung für die Rückfahrt"),
      `${localDateTime(returning.dateTime)} · ${returning.pickup} → ${returning.dropoff}`]);
  } else {
    const { experience, accommodation } = booking.draft;
    const { adults, children, infants } = experience.participants;
    rows.push(
      [text("Experience ID", "Erlebnisnummer"), experience.tourId],
      [text("Travel date", "Reisedatum"), [experience.date, booking.quotation.departure].filter(Boolean).join(" ")],
      [text("Adults / children / infants", "Erwachsene / Kinder / Kleinkinder"), `${adults} / ${children} / ${infants}`]
    );
    if (booking.liveaboard) {
      const trip = booking.liveaboard;
      rows.push(
        [text("Vessel", "Schiff"), trip.vessel],
        [text("Departure and arrival ports", "Abfahrts- und Ankunftshafen"), `${trip.departurePort} → ${trip.arrivalPort}`],
        [text("Return date", "Rückkehrdatum"), trip.endsOn],
        [text("Cabin category", "Kabinenkategorie"), trip.cabinCategory],
        [text("Itinerary", "Reiseroute"), trip.itinerary.join(" · ")],
        [text("Cancellation terms", "Stornierungsbedingungen"), trip.cancellation]
      );
    }
    if (accommodation.hotelName) rows.push([text("Hotel supplied for pickup", "Für die Abholung angegebenes Hotel"), accommodation.hotelName]);
  }

  rows.push([text("Confirmed amount", "Bestätigter Betrag"), amount(minor)]);
  if (cancelled) rows.push([text("Settlement", "Abrechnung"), cancelledPaymentNote(language)]);
  else if (flexible) {
    const { summary, entries } = flexible;
    rows.push(
      [text("Payment status", "Zahlungsstatus"), paymentLabel(summary.payment_status, language)],
      [text("Net paid", "Netto bezahlt"), amount(Number(summary.net_minor))],
      [text("Outstanding", "Offener Betrag"), amount(Number(summary.outstanding_minor))]
    );
    if (summary.deposit_due) rows.push([text("Deposit due (UTC)", "Anzahlung fällig (UTC)"),
      `${amount(Number(summary.deposit_minor))} · ${summary.deposit_due.toISOString()}`]);
    rows.push([summary.deposit_due ? text("Balance due (UTC)", "Restbetrag fällig (UTC)")
      : text("Full amount due (UTC)", "Gesamtbetrag fällig (UTC)"), summary.balance_due.toISOString()]);
    if (kind === "receipt") {
      const reversed = new Set(entries.filter(entry => entry.kind === "correction").map(entry => Number(entry.related_event)));
      for (const entry of (selected ? [selected] : entries)) {
        const correction = reversed.has(Number(entry.event_id)) ? text(" · Corrected", " · Korrigiert") : "";
        rows.push([`${paymentLabel(entry.kind, language)} #${entry.event_id}${correction}`,
          `${amount(Number(entry.delta_minor))} · ${entry.recorded_at.toISOString()}`]);
      }
    }
  } else if (manual) {
    const recorded = manual.scope === "rehearsal"
      ? text("Simulated manual payment recorded", "Simulierter manueller Zahlungseingang erfasst")
      : text("Verified manual payment", "Bestätigter manueller Zahlungseingang");
    rows.push([recorded, amount(Number(manual.amount_minor))],
      [text("Recorded at (UTC)", "Erfasst am (UTC)"), manual.recorded_at.toISOString()]);
  } else if (payment) {
    const paymentStatus = payment.status === "paid" ? text("Paid", "Bezahlt")
      : payment.status === "refunded" ? text("Refunded", "Erstattet")
      : payment.status === "partially_refunded" ? text("Partially refunded", "Teilweise erstattet")
      : payment.expired ? text("Expired", "Abgelaufen")
      : payment.status === "failed" ? text("Failed", "Fehlgeschlagen")
      : text("Pending", "Ausstehend");
    rows.push(
      [text("Simulation payment status", "Simulierter Zahlungsstatus"), paymentStatus],
      [text("Amount requested", "Angeforderter Betrag"), amount(Number(payment.amount_minor))]
    );
    if (kind === "payment-request") rows.push([text("Deadline (UTC)", "Frist (UTC)"), payment.expires_at.toISOString()]);
    if (Number(payment.captured_minor)) rows.push(
      [text("Captured", "Eingegangen"), amount(Number(payment.captured_minor))],
      [text("Refunded", "Erstattet"), amount(Number(payment.refunded_minor))],
      [text("Transaction", "Transaktion"), payment.transaction_reference ?? ""]
    );
  }
  return {
    title: cancelled ? text("Cancellation confirmation", "Stornierungsbestätigung")
      : original ? text("Original booking confirmation", "Ursprüngliche Buchungsbestätigung")
      : titles[kind][de ? 1 : 0],
    continued: text("continued", "Fortsetzung"),
    note: kind === "invoice-specimen"
      ? text("Test document only. No amount is due and no tax invoice has been issued.",
        "Nur ein Testdokument. Es ist kein Betrag fällig und es wurde keine Steuerrechnung ausgestellt.")
      : flexible?.rehearsal ? text("Simulation only. No payment is due. Travel times are local to Egypt.",
        "Nur Simulation. Es ist keine Zahlung fällig. Reisezeiten sind ägyptische Ortszeit.")
      : text("Travel times are local to Egypt.", "Reisezeiten sind ägyptische Ortszeit."),
    watermark: flexible?.rehearsal || payment || manual?.scope === "rehearsal" || (booking.product === "experience" && (booking.privateCatalogReleaseId || booking.liveaboard))
      ? "PRIVATE SIMULATION" : null,
    rows: rows.map(([key, value]) => [key, clean(value)] as const)
  };
}

async function logo() {
  for (const root of ["dist/client", "public"]) {
    const file = await readFile(resolve(root, "images/logo-brand.jpg")).catch(() => null);
    if (file) return file;
  }
  return null;
}

export async function renderBookingPdf(model: NonNullable<ReturnType<typeof bookingPdfModel>>) {
  const mark = await logo();
  const pdf = new PDFDocument({ size: "A4", margin: 52, info: { Title: model.title, Author: business.legalName } });
  const result = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    pdf.on("data", chunk => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  const ink = "#102d3c";
  const accent = "#176477";
  function header(continued = false) {
    pdf.rect(0, 0, pdf.page.width, 9).fill(accent);
    if (mark) pdf.image(mark, 52, 33, { fit: [118, 52] });
    pdf.font("Helvetica-Bold").fontSize(13).fillColor(ink).text(business.legalName, 185, 42, { align: "right" });
    pdf.font("Helvetica").fontSize(10).text(business.contact.email, 185, 61, { align: "right" });
    const heading = continued ? `${model.title} · ${model.continued}` : model.title;
    pdf.font("Helvetica-Bold").fontSize(continued ? 18 : 26).text(heading, 52, 105);
    if (model.watermark) pdf.font("Helvetica-Bold").fontSize(10).fillColor(accent).text(model.watermark);
    pdf.moveDown(0.7);
  }
  header();
  pdf.on("pageAdded", () => {
    header(true);
    pdf.font("Helvetica").fontSize(11).fillColor(ink);
  });
  for (const [label, value] of model.rows) {
    pdf.font("Helvetica").fontSize(11);
    const height = pdf.heightOfString(value, { width: pdf.page.width - 104 });
    if (pdf.y + height + 44 > pdf.page.height - pdf.page.margins.bottom) pdf.addPage();
    pdf.font("Helvetica-Bold").fontSize(10).fillColor(accent).text(label);
    pdf.font("Helvetica").fontSize(11).fillColor(ink).text(value);
    pdf.moveDown(0.45);
  }
  pdf.moveDown(0.7).fontSize(9).fillColor(ink).text(model.note);
  pdf.end();
  return result;
}
