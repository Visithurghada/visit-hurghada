import nodemailer from "nodemailer";

export function createBookingSmtpTransport() {
  const { BOOKING_SMTP_HOST, BOOKING_SMTP_USER, BOOKING_SMTP_PASSWORD } = process.env;
  if (!BOOKING_SMTP_HOST || !BOOKING_SMTP_USER || !BOOKING_SMTP_PASSWORD) {
    throw new Error("Booking email configuration is incomplete");
  }

  return nodemailer.createTransport({
    host: BOOKING_SMTP_HOST,
    port: 465,
    secure: true,
    auth: { user: BOOKING_SMTP_USER, pass: BOOKING_SMTP_PASSWORD },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000
  });
}
