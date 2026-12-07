import { connectBookingDatabase } from "./booking-database.ts";
import { reviewTransferBooking } from "./transfer-booking-review.ts";

const [action, reference, ...extra] = process.argv.slice(2);
if ((action !== "status" && action !== "approve" && action !== "decline") || !reference || extra.length) {
  console.error("Usage: npm run booking:review-transfer -- <status|approve|decline> <request-reference>");
  process.exitCode = 1;
} else {
  try {
    const pool = connectBookingDatabase();
    try {
      const result = await reviewTransferBooking(pool, action, reference);
      console.log(JSON.stringify(result, null, 2));
      if (!["pending-approval", "approved", "declined"].includes(result.status)) process.exitCode = 1;
    } finally {
      await pool.end();
    }
  } catch {
    console.error("Transfer review failed. Check the private database and applied migrations.");
    process.exitCode = 1;
  }
}
