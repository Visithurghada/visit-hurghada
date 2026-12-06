import { createPool } from "mysql2/promise";

export function connectBookingDatabase() {
  const { BOOKING_DB_HOST, BOOKING_DB_USER, BOOKING_DB_PASSWORD, BOOKING_DB_NAME } = process.env;
  if (!BOOKING_DB_HOST || !BOOKING_DB_USER || !BOOKING_DB_PASSWORD || !BOOKING_DB_NAME) {
    throw new Error("Booking database configuration is incomplete");
  }

  return createPool({
    host: BOOKING_DB_HOST,
    user: BOOKING_DB_USER,
    password: BOOKING_DB_PASSWORD,
    database: BOOKING_DB_NAME,
    connectionLimit: 4,
    timezone: "Z",
    connectTimeout: 5000
  });
}
