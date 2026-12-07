import { checkNotificationWorker } from "./src/server/send-booking-notifications.ts";

try {
  await checkNotificationWorker();
} catch {
  console.error("Booking notification worker check failed.");
  process.exitCode = 1;
}
