import type { APIRoute } from "astro";
import { getAdminPool } from "./booking-admin-data.ts";
import { applySyntheticWebhook, syntheticPaymentsEnabled } from "./synthetic-payments.ts";

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  const reply = (status: number, outcome: string) => new Response(outcome, { status, headers: { "Cache-Control": "no-store" } });
  if (!syntheticPaymentsEnabled()) return reply(404, "Not found");
  const reader = request.body?.getReader();
  if (!reader) return reply(400, "Invalid event");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) {
        await reader.cancel();
        return reply(413, "Event too large");
      }
      chunks.push(value);
    }
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
    const outcome = await applySyntheticWebhook(getAdminPool(), raw, request.headers.get("x-vh-signature") ?? "");
    const status = outcome === "applied" || outcome === "ignored" || outcome === "duplicate" ? 200
      : outcome === "invalid-signature" ? 401 : outcome === "conflict" ? 409 : 422;
    return reply(status, outcome);
  } catch (error) {
    return reply(error instanceof TypeError ? 400 : 503, "Event unavailable");
  } finally { reader.releaseLock(); }
};
