import type { Pool } from "mysql2/promise";
import { reviewBooking, type BookingReviewAction } from "./booking-review.ts";

export type TransferReviewAction = BookingReviewAction;

export function reviewTransferBooking(pool: Pool, action: TransferReviewAction, reference: string, options: {
  now?: Date;
  availabilityConfirmed?: boolean;
} = {}) {
  return reviewBooking(pool, action, reference, { ...options, product: "transfer" });
}
