import type { BookingRequestDependencies } from "../lib/booking-request.ts";
import { receiveBookingRequest, type BookingSubmission, type StorePendingBookingRequest } from "./booking-request-intake.ts";

const maximumBodyBytes = 16_384;

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function parseRequestBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("Empty body");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let json = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(json + decoder.decode()) as BookingSubmission;
      bytes += value.byteLength;
      if (bytes > maximumBodyBytes) {
        await reader.cancel();
        throw new RangeError("Request body exceeds limit");
      }
      json += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export function createBookingRequestHandler(
  dependencies: BookingRequestDependencies,
  origin: string,
  store: StorePendingBookingRequest,
  acceptsRequest: (client: string) => boolean,
  clock = () => new Date(),
  productAvailable: (input: BookingSubmission) => boolean = () => true
) {
  return async (request: Request, client: string) => {
    if (request.method !== "POST") return reply(405, { status: "invalid" });
    if (request.headers.get("origin") !== origin) return reply(403, { status: "invalid" });
    if (!acceptsRequest(client)) return reply(429, { status: "unavailable" });
    if (
      dependencies.draft.checkout.checkoutEnabled !== true ||
      dependencies.legalPolicy.submissionEnabled !== true
    ) return reply(503, { status: "unavailable" });
    if (request.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/json") {
      return reply(415, { status: "invalid" });
    }

    let input: BookingSubmission;
    try {
      input = await parseRequestBody(request);
    } catch (error) {
      return reply(error instanceof RangeError ? 413 : 400, { status: "invalid" });
    }

    try {
      if (!input || !productAvailable(input)) return reply(422, { status: "invalid" });
      const result = await receiveBookingRequest(
        dependencies, store, request.headers.get("idempotency-key") ?? "", input, clock()
      );
      switch (result.status) {
        case "pending-approval": return reply(200, result);
        case "quote-changed":
        case "conflict": return reply(409, result);
        case "unavailable": return reply(503, result);
        case "invalid": return reply(422, result);
      }
    } catch {
      return reply(503, { status: "unavailable" });
    }
  };
}
