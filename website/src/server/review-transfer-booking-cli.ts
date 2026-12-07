import { connectBookingDatabase } from "./booking-database.ts";
import { reviewTransferBooking } from "./transfer-booking-review.ts";

const [action, reference, ...flags] = process.argv.slice(2);
const availabilityConfirmed = flags.length === 1 && flags[0] === "--availability-confirmed";
if ((action !== "status" && action !== "approve" && action !== "decline") || !reference
  || (action === "approve" ? !availabilityConfirmed : flags.length !== 0)) {
  console.error("Usage: npm run booking:review-transfer -- <status|approve|decline> <request-reference>");
  console.error("Approval requires --availability-confirmed after checking the assigned vehicle and every leg.");
  process.exitCode = 1;
} else {
  try {
    const pool = connectBookingDatabase();
    try {
      const result = await reviewTransferBooking(pool, action, reference, { availabilityConfirmed });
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
