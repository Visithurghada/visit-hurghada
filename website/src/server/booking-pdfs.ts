import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import PDFDocument from "pdfkit";
import type { PendingBookingRequest } from "./booking-request-intake.ts";
import type { getManualPaymentRehearsal } from "./manual-payment-rehearsals.ts";
import type { getSyntheticPayment } from "./synthetic-payments.ts";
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
type RehearsalReceipt = Awaited<ReturnType<typeof getManualPaymentRehearsal>>;
type Language = "en" | "de";

export const isBookingPdfKind = (kind: string): kind is BookingPdfKind => Object.hasOwn(titles, kind);
const localDateTime = (value: string) => value.replace("T", " ");
const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();

export function bookingPdfModel(kind: BookingPdfKind, language: Language, reference: string,
  booking: PendingBookingRequest, payment: Payment, rehearsal: RehearsalReceipt = null) {
  const de = language === "de";
  const text = (en: string, german: string) => de ? german : en;
  const amount = (minor: number) => new Intl.NumberFormat(de ? "de-DE" : "en-GB",
    { style: "currency", currency: "EUR", currencyDisplay: "code" }).format(minor / 100);
  if (kind === "payment-request" && (!payment || rehearsal || payment.expired || Number(payment.captured_minor))) return null;
  if (kind === "receipt" && !rehearsal && !Number(payment?.captured_minor)) return null;
  if (kind === "invoice-specimen" && !rehearsal) return null;
  const rows: [string, string][] = [
    [text("Booking reference", "Buchungsnummer"), reference],
    [text("Guest", "Gast"), `${booking.draft.customer.firstName} ${booking.draft.customer.lastName}`]
  ];
  const minor = booking.product === "transfer" ? booking.quotation.totalCents
    : Math.round((booking.quotation.breakdown?.total ?? NaN) * 100);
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
    if (accommodation.hotelName) rows.push([text("Hotel supplied for pickup", "Für die Abholung angegebenes Hotel"), accommodation.hotelName]);
  }

  rows.push([text("Confirmed amount", "Bestätigter Betrag"), amount(minor)]);
  if (rehearsal) {
    rows.push(
      [text("Simulated manual payment recorded", "Simulierter manueller Zahlungseingang erfasst"), amount(Number(rehearsal.amount_minor))],
      [text("Recorded at (UTC)", "Erfasst am (UTC)"), rehearsal.recorded_at.toISOString()]
    );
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
    title: titles[kind][de ? 1 : 0],
    continued: text("continued", "Fortsetzung"),
    note: kind === "invoice-specimen"
      ? text("Test document only. No amount is due and no tax invoice has been issued.",
        "Nur ein Testdokument. Es ist kein Betrag fällig und es wurde keine Steuerrechnung ausgestellt.")
      : text("Travel times are local to Egypt.", "Reisezeiten sind ägyptische Ortszeit."),
    watermark: payment || rehearsal || (booking.product === "experience" && booking.privateCatalogReleaseId)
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
