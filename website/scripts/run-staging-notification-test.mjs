import assert from "node:assert/strict";
import { connectBookingDatabase } from "../src/server/booking-database.ts";
import { createBookingSmtpTransport } from "../src/server/booking-smtp.mjs";
import { sendPendingBookingNotifications } from "../src/server/send-booking-notifications.ts";
import { submitSyntheticTransfer } from "./smoke-booking-notification-flow.mjs";

export async function runStagingNotificationTest(key) {
  assert.match(key, /^staging-notification-[a-zA-Z0-9_-]{8,64}$/);
  const pool = connectBookingDatabase();
  try {
    const booking = await submitSyntheticTransfer(pool, key);
    const transport = createBookingSmtpTransport();
    try {
      await sendPendingBookingNotifications(pool, {
        sendMail: message => transport.sendMail({
          ...message,
          subject: `[STAGING TEST] ${message.subject}`,
          text: `Synthetic test. No customer booking or payment.\n\n${message.text}`
        })
      }, process.env.BOOKING_SMTP_USER, key);
    } finally {
      transport.close();
    }
    const [rows] = await pool.execute(
      "SELECT notification_sent_at FROM booking_requests WHERE request_key = ?", [key]
    );
    assert.ok(rows[0]?.notification_sent_at);
    console.log(`Staging transfer notification recorded as sent. Reference ${booking.reference}`);
  } finally {
    await pool.end();
  }
}
