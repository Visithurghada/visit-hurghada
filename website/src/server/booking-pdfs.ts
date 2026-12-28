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
// Travel values are wall-clock dates in Egypt. Never reinterpret them in the host timezone.
export function bookingPdfLocalDate(value: string, language: Language) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?$/.exec(value);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const parsed = new Date(`${year}-${month}-${day}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== `${year}-${month}-${day}`) return value;
  const date = language === "de" ? `${day}.${month}.${year}`
    : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
      .format(parsed);
  return date + (time ? ` · ${time}` : "");
}
// Stored deadlines and ledger events are absolute instants. Render them in the
// same Egypt timezone as the customer portal (including seasonal clock changes).
const egyptClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
export function bookingPdfEgyptInstant(value: Date, language: Language) {
  const parts = Object.fromEntries(egyptClock.formatToParts(value).map(({ type, value }) => [type, value]));
  return bookingPdfLocalDate(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`, language);
}

export function bookingPdfFilename(kind: BookingPdfKind, language: Language, transaction: string | null = null) {
  if (transaction !== null && (kind !== "receipt" || !/^\d{1,15}$/.test(transaction))) {
    throw new Error("Invalid receipt transaction");
  }
  return `visit-hurghada-${kind}${transaction === null ? "" : "-transaction-" + transaction}-${language}.pdf`;
}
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
  if (transaction !== null && (kind !== "receipt" || !selected)) return null;
  if (kind === "invoice-specimen" && manual?.scope !== "rehearsal") return null;
  const current = liveaboard && "status" in liveaboard ? liveaboard : undefined;
  const original = liveaboard && "original" in liveaboard;
  const cancelled = current?.status === "cancelled";
  const transactions: [string, string, string][] = [];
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
      [text("Outbound pickup", "Abholung für die Hinfahrt"), `${bookingPdfLocalDate(outbound.dateTime, language)} · ${outbound.pickup}`],
      [text("Drop-off", "Ziel"), outbound.dropoff],
      [text("Passengers / suitcases", "Fahrgäste / Koffer"), `${passengers} / ${suitcases}`]
    );
    if (returning) rows.push([text("Return pickup", "Abholung für die Rückfahrt"),
      `${bookingPdfLocalDate(returning.dateTime, language)} · ${returning.pickup} - ${returning.dropoff}`]);
  } else {
    const { experience, accommodation } = booking.draft;
    const { adults, children, infants } = experience.participants;
    rows.push(
      [text("Experience ID", "Erlebnisnummer"), experience.tourId],
      [text("Travel date", "Reisedatum"), [bookingPdfLocalDate(experience.date, language), booking.quotation.departure].filter(Boolean).join(" · ")],
      [text("Adults / children / infants", "Erwachsene / Kinder / Kleinkinder"), `${adults} / ${children} / ${infants}`]
    );
    if (booking.liveaboard) {
      const trip = booking.liveaboard;
      rows.push(
        [text("Vessel", "Schiff"), trip.vessel],
        [text("Departure and arrival ports", "Abfahrts- und Ankunftshafen"), `${trip.departurePort} - ${trip.arrivalPort}`],
        [text("Return date", "Rückkehrdatum"), bookingPdfLocalDate(trip.endsOn, language)],
        [text("Cabin category", "Kabinenkategorie"), trip.cabinCategory],
        [text("Itinerary", "Reiseroute"), trip.itinerary.join(" · ")],
        [text("Cancellation terms", "Stornierungsbedingungen"), trip.cancellation]
      );
    }
    if (accommodation.hotelName) rows.push([text("Hotel supplied for pickup", "Für die Abholung angegebenes Hotel"), accommodation.hotelName]);
  }

  const paymentStart = rows.length;
  rows.push([text("Confirmed amount", "Bestätigter Betrag"), amount(minor)]);
  if (cancelled) rows.push([text("Settlement", "Abrechnung"), cancelledPaymentNote(language)]);
  else if (flexible) {
    const { summary, entries } = flexible;
    rows.push(
      [text("Payment status", "Zahlungsstatus"), paymentLabel(summary.payment_status, language)],
      [text("Net paid", "Netto bezahlt"), amount(Number(summary.net_minor))],
      [text("Outstanding", "Offener Betrag"), amount(Number(summary.outstanding_minor))]
    );
    if (summary.deposit_due) rows.push([text("Deposit due (Egypt time)", "Anzahlung fällig (Ägypten)"),
      `${amount(Number(summary.deposit_minor))} · ${bookingPdfEgyptInstant(summary.deposit_due, language)}`]);
    rows.push([summary.deposit_due ? text("Balance due (Egypt time)", "Restbetrag fällig (Ägypten)")
      : text("Full amount due (Egypt time)", "Gesamtbetrag fällig (Ägypten)"), bookingPdfEgyptInstant(summary.balance_due, language)]);
    if (kind === "receipt") {
      const reversed = new Set(entries.filter(entry => entry.kind === "correction").map(entry => Number(entry.related_event)));
      for (const entry of (selected ? [selected] : entries)) {
        const correction = reversed.has(Number(entry.event_id)) ? text(" · Corrected", " · Korrigiert") : "";
        transactions.push([`${paymentLabel(entry.kind, language)} #${entry.event_id}${correction}`,
          bookingPdfEgyptInstant(entry.recorded_at, language), amount(Number(entry.delta_minor))]);
      }
    }
  } else if (manual) {
    const recorded = manual.scope === "rehearsal"
      ? text("Simulated manual payment recorded", "Simulierter manueller Zahlungseingang erfasst")
      : text("Verified manual payment", "Bestätigter manueller Zahlungseingang");
    rows.push([recorded, amount(Number(manual.amount_minor))],
      [text("Recorded at (Egypt time)", "Erfasst am (Ägypten)"), bookingPdfEgyptInstant(manual.recorded_at, language)]);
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
    if (kind === "payment-request") rows.push([text("Deadline (Egypt time)", "Frist (Ägypten)"), bookingPdfEgyptInstant(payment.expires_at, language)]);
    if (Number(payment.captured_minor)) rows.push(
      [text("Captured", "Eingegangen"), amount(Number(payment.captured_minor))],
      [text("Refunded", "Erstattet"), amount(Number(payment.refunded_minor))],
      [text("Transaction", "Transaktion"), payment.transaction_reference ?? ""]
    );
  }
  return {
    title: cancelled ? text("Cancellation confirmation", "Stornierungsbestätigung")
      : original ? text("Original booking confirmation", "Ursprüngliche Buchungsbestätigung")
      : kind === "receipt" && selected ? text(`Payment receipt #${selected.event_id}`, `Zahlungsbeleg #${selected.event_id}`)
      : kind === "receipt" && flexible ? text("Payment receipt - history", "Zahlungsbeleg - Verlauf")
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
    paymentStart,
    bookingHeading: text("Reservation details", "Buchungsdetails"),
    paymentHeading: selected ? text("Current booking payment summary", "Aktuelle Zahlungsübersicht")
      : text("Payment summary", "Zahlungsübersicht"),
    transactionHeading: selected ? text("Selected transaction", "Ausgewählte Transaktion")
      : text("Transaction history", "Zahlungsverlauf"),
    transactionColumns: [text("Transaction", "Transaktion"), text("Recorded (Egypt time)", "Erfasst (Ägypten)"), text("Amount", "Betrag")] as const,
    transactions: transactions.map(row => row.map(clean) as [string, string, string]),
    outstandingLabel: text("Outstanding", "Offener Betrag"),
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

type PdfModel = NonNullable<ReturnType<typeof bookingPdfModel>>;
type RenderModel = Pick<PdfModel, "title" | "continued" | "watermark" | "note" | "rows"> &
  Partial<Omit<PdfModel, "title" | "continued" | "watermark" | "note" | "rows">>;

export async function renderBookingPdf(model: RenderModel) {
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
  const muted = "#526674";
  const margin = 52;
  const width = pdf.page.width - 2 * margin;
  const bottom = pdf.page.height - 92;
  let y = 0;
  let pageNumber = 0;

  // Explicit positions and measured line heights prevent PDFKit's automatic pagination
  // from placing a table row or simulation notice outside the content area.
  function header(continued = false) {
    pageNumber++;
    pdf.rect(0, 0, pdf.page.width, 9).fill(accent);
    if (mark) pdf.image(mark, margin, 29, { fit: [118, 52] });
    pdf.font("Helvetica-Bold").fontSize(13).fillColor(ink).text(business.legalName, 185, 36, { width: pdf.page.width - 185 - margin, align: "right" });
    pdf.font("Helvetica").fontSize(10).fillColor(muted).text(business.contact.email, 185, 54, { width: pdf.page.width - 185 - margin, align: "right" });
    const heading = continued ? `${model.title} · ${model.continued}` : model.title;
    pdf.font("Helvetica-Bold").fontSize(continued ? 18 : 25).fillColor(ink).text(heading, margin, 91, { width });
    y = pdf.y + 9;
    if (model.watermark) {
      pdf.roundedRect(margin, y, width, 23, 3).fill("#E8F4F6");
      pdf.font("Helvetica-Bold").fontSize(10).fillColor(accent).text(model.watermark, margin + 9, y + 6, { width: width - 18, lineBreak: false });
      y += 33;
    }
    pdf.moveTo(margin, bottom + 12).lineTo(margin + width, bottom + 12).strokeColor("#CBD7DC").stroke();
    pdf.font("Helvetica").fontSize(8).fillColor(muted)
      .text(business.website, margin, bottom + 22, { lineBreak: false })
      .text(String(pageNumber), margin, bottom + 22, { width, align: "right", lineBreak: false });
    y += 5;
  }
  function newPage() {
    pdf.addPage();
    header(true);
  }
  function ensure(height: number) {
    if (y + height > bottom) newPage();
  }
  function section(title: string) {
    ensure(54);
    pdf.font("Helvetica-Bold").fontSize(12).fillColor(accent).text(title, margin, y, { width });
    y = pdf.y + 7;
    pdf.moveTo(margin, y).lineTo(margin + width, y).strokeColor("#CBD7DC").stroke();
    y += 5;
  }
  // Wrap words, including unusually long unbroken customer-supplied values, before
  // drawing lines. Very long itinerary/terms rows can flow over multiple pages.
  function lines(value: string, available: number, bold = false, size = 10) {
    pdf.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
    const result: string[] = [];
    let line = "";
    for (const word of value.split(/\s+/)) {
      if (line && pdf.widthOfString(line + " " + word) <= available) { line += " " + word; continue; }
      if (line) { result.push(line); line = ""; }
      for (const character of word) {
        if (line && pdf.widthOfString(line + character) > available) { result.push(line); line = ""; }
        line += character;
      }
    }
    if (line || !result.length) result.push(line);
    return result;
  }
  const lineHeight = 14;
  function row(label: string, value: string, emphasize: boolean) {
    const labelWidth = 160;
    const valueWidth = width - labelWidth - 24;
    const left = lines(label, labelWidth - 12, true);
    const right = lines(value, valueWidth, emphasize, emphasize ? 12 : 10);
    const count = Math.max(left.length, right.length);
    let offset = 0;
    while (offset < count) {
      ensure(28);
      const n = Math.min(count - offset, Math.floor((bottom - y - 10) / lineHeight));
      const height = n * lineHeight + 10;
      if (emphasize) pdf.roundedRect(margin, y, width, height, 3).fill("#E8F4F6");
      else pdf.moveTo(margin, y + height).lineTo(margin + width, y + height).strokeColor("#E2E9EC").lineWidth(0.5).stroke();
      for (let i = 0; i < n; i++) {
        const yy = y + 5 + i * lineHeight;
        if (left[offset + i] !== undefined) pdf.font("Helvetica-Bold").fontSize(10).fillColor(accent)
          .text(left[offset + i], margin + 8, yy, { width: labelWidth - 12, lineBreak: false });
        if (right[offset + i] !== undefined) pdf.font(emphasize ? "Helvetica-Bold" : "Helvetica").fontSize(emphasize ? 12 : 10).fillColor(ink)
          .text(right[offset + i], margin + labelWidth + 8, yy, { width: valueWidth, lineBreak: false });
      }
      y += height;
      offset += n;
      if (offset < count) newPage();
    }
  }

  header();
  if (model.bookingHeading) section(model.bookingHeading);
  for (const [index, [label, value]] of model.rows.entries()) {
    if (index === model.paymentStart && model.paymentHeading) {
      y += 14;
      section(model.paymentHeading);
    }
    row(label, value, label === model.outstandingLabel);
  }
  if (model.transactions?.length && model.transactionColumns && model.transactionHeading) {
    const headings = model.transactionColumns;
    const columns = [width * .40, width * .36, width * .24];
    const starts = [margin, margin + columns[0], margin + columns[0] + columns[1]];
    function tableHeader() {
      pdf.rect(margin, y, width, 25).fill(accent);
      headings.forEach((label, index) => pdf.font("Helvetica-Bold").fontSize(9).fillColor("#FFFFFF")
        .text(label, starts[index] + 8, y + 7, { width: columns[index] - 16, align: index === 2 ? "right" : "left", lineBreak: false }));
      y += 25;
    }
    y += 14;
    ensure(90);
    section(model.transactionHeading);
    tableHeader();
    for (const [index, entry] of model.transactions.entries()) {
      const wrapped = entry.map((cell, i) => lines(cell, columns[i] - 16, i === 2));
      const count = Math.max(...wrapped.map(cell => cell.length));
      const height = count * lineHeight + 12;
      if (y + height > bottom) {
        newPage();
        section(model.transactionHeading);
        tableHeader();
      }
      if (index % 2 === 0) pdf.rect(margin, y, width, height).fill("#F3F7F9");
      wrapped.forEach((cell, i) => cell.forEach((line, j) => pdf.font(i === 2 ? "Helvetica-Bold" : "Helvetica").fontSize(10).fillColor(ink)
        .text(line, starts[i] + 8, y + 6 + j * lineHeight, { width: columns[i] - 16, align: i === 2 ? "right" : "left", lineBreak: false })));
      y += height;
      pdf.moveTo(margin, y).lineTo(margin + width, y).strokeColor("#E2E9EC").lineWidth(0.5).stroke();
    }
  }
  y += 14;
  pdf.font("Helvetica").fontSize(9);
  ensure(pdf.heightOfString(model.note, { width }) + 8);
  pdf.fillColor(muted).text(model.note, margin, y, { width });
  pdf.end();
  return result;
}
