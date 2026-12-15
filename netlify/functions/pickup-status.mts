import type { Config } from "@netlify/functions";
import { customerPickupStatus, readPickup } from "../lib/pickup.mjs";
import { isSameOrigin, json } from "../lib/location.mjs";

// A status token is random, returned only to the customer at check-in,
// and stored as a SHA-256 digest. Never send names, vehicles, or token URLs.
export default async function handler(request: Request) {
  if (request.method !== "POST") return json({ message: "Method not allowed." }, 405, { Allow: "POST" });
  if (!isSameOrigin(request)) return json({ message: "Request not accepted." }, 403);
  if (!(request.headers.get("content-type") || "").startsWith("application/json")) return json({ message: "Invalid request." }, 415);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 200) return json({ message: "Request too large." }, 413);
  try {
    const raw = await request.text();
    if (raw.length > 200) return json({ message: "Request too large." }, 413);
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) return json({ message: "Invalid request." }, 400);
    const preview = process.env.CONTEXT === "deploy-preview" || new URL(request.url).hostname.startsWith("deploy-preview-");
    const current = await readPickup(preview);
    const result = customerPickupStatus(current, input.statusToken);
    if (!result) return json({ message: "Your check-in status is no longer available." }, 404);
    return json({ status: result.status, updatedAt: result.updatedAt });
  } catch (error) {
    if (error instanceof SyntaxError) return json({ message: "Invalid request." }, 400);
    console.error("Pickup status lookup failed", error instanceof Error ? error.message : "error");
    return json({ message: "Could not check your pickup status right now." }, 503);
  }
}
export const config = {
  path: "/api/pickup/status",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: "ip", windowSize: 60, windowLimit: 90 },
} satisfies Config;
