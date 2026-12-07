import { createBookingSmtpTransport } from "./booking-smtp.mjs";
import type { RowDataPacket } from "mysql2/promise";
import business from "../data/business-config.json" with { type: "json" };
import infrastructure from "../data/infrastructure-config.json" with { type: "json" };
import { connectBookingDatabase } from "./booking-database.ts";
import type { StorePendingBookingRequest } from "./booking-request-intake.ts";

type PendingRequest = Parameters<StorePendingBookingRequest>[1];

function transferDetails(record: Extract<PendingRequest, { product: "transfer" }>) {
  const { from, to, vehicle, passengers, suitcases, outbound, returning, extras } = record.draft.transfer;
  const journey = (label: string, leg: typeof outbound) =>
    `${label}: ${leg.dateTime} (Egypt time), ${leg.pickup} to ${leg.dropoff}${leg.flightNumber ? `, flight ${leg.flightNumber}` : ""}`;

  return [
    `Private transfer: ${from} to ${to} (${vehicle})`,
    `${passengers} passenger(s), ${suitcases} suitcase(s)`,
    journey("Outbound", outbound),
    ...(returning ? [journey("Return", returning)] : []),
    ...(extras.length ? [`Extras: ${extras.join(", ")}`] : []),
    `Indicative quote: ${record.quotation.totalCents / 100} EUR`
  ];
}

function experienceDetails(record: Extract<PendingRequest, { product: "experience" }>) {
  const { experience, accommodation } = record.draft;
  const { breakdown } = record.quotation;
  const { adults, children, infants } = experience.participants;
  return [
    `Experience: ${experience.tourId} (${experience.mode})`,
    `Date: ${experience.date} ${experience.departure ?? ""}`,
    `Pickup: ${experience.pickupZoneId} / ${accommodation.hotelName}`,
    `Participants: ${adults} adult(s), ${children} child(ren), ${infants} infant(s)`,
    breakdown ? `Indicative quote: ${breakdown.total} EUR` : "Individual quotation required."
  ];
}

export async function sendPendingBookingNotifications(
  pool: ReturnType<typeof connectBookingDatabase>,
  transport: Pick<ReturnType<typeof createBookingSmtpTransport>, "sendMail">,
  sender: string,
  requestKey?: string
) {
  for (let count = 0; count < 10; count++) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT reference, payload FROM booking_requests
         WHERE notification_sent_at IS NULL${requestKey ? " AND request_key = ?" : ""}
         ORDER BY received_at LIMIT 1 FOR UPDATE`, requestKey ? [requestKey] : []
      );
      const row = rows[0];
      if (!row) {
        await connection.commit();
        break;
      }

      const record = (typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload) as PendingRequest;
      const { customer, paymentPreference, language } = record.draft;
      const quotation = record.quotation;
      const details = record.product === "transfer"
        ? transferDetails(record)
        : experienceDetails(record);
      const message = await transport.sendMail({
        from: sender,
        to: business.contact.email,
        subject: `Visit Hurghada booking request ${row.reference}`,
        messageId: `<booking-${row.reference}@visit-hurghada.de>`,
        text: [
          `Pending manual approval. Reference ${row.reference}`,
          `Customer: ${customer.firstName} ${customer.lastName}`,
          `Email: ${customer.email}`,
          `Phone: ${customer.phone}`,
          `Language: ${language}`,
          ...details,
          `Requested currency: ${quotation.requestedCurrency}`,
          paymentPreference === "cash"
            ? "Payment preference: cash on the trip day."
            : "Payment preference: team emails payment link after approval."
        ].join("\n")
      });
      if (message.accepted.length === 0) throw new Error("Booking email was rejected");

      await connection.execute(
        "UPDATE booking_requests SET notification_sent_at = UTC_TIMESTAMP(3) WHERE reference = ?",
        [row.reference]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

export async function checkNotificationWorker() {
  const pool = connectBookingDatabase();
  try {
    await pool.query("SELECT notification_sent_at FROM booking_requests LIMIT 0");
    const transport = createBookingSmtpTransport();
    try {
      await transport.verify();
      console.log(`Booking notification worker check passed at ${new Date().toISOString()}`);
    } finally {
      transport.close();
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  if (process.argv[2] === "--check") {
    await checkNotificationWorker();
    return;
  }
  if (!infrastructure.communication.transactionalEmail.enabled) return;
  const pool = connectBookingDatabase();
  try {
    const transport = createBookingSmtpTransport();
    try {
      await sendPendingBookingNotifications(pool, transport, process.env.BOOKING_SMTP_USER!);
    } finally {
      transport.close();
    }
  } finally {
    await pool.end();
  }
}

if (import.meta.main) main().catch(() => {
  // Avoid exposing request payloads or credentials in cron logs.
  console.error("Booking notification job failed; unsent requests remain pending.");
  process.exitCode = 1;
});
