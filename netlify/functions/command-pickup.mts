import type { Config } from "@netlify/functions";
import { deliverArrival, markComingOut, pickupQueue, readPickup, setPickupEnabled } from "../lib/pickup.mjs";
import { hasValidSession, isPasswordConfigured, isSameOrigin, json } from "../lib/location.mjs";

function isPreview(request: Request) { return process.env.CONTEXT === "deploy-preview" || new URL(request.url).hostname.startsWith("deploy-preview-"); }
export default async function handler(request: Request) {
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ message: "Method not allowed." }, 405, { Allow: "GET, POST" });
  }
  // Command Center preview already offers a demo login; the pickup data is held in a
  // deploy-specific Blob store and can never affect production.
  const preview = isPreview(request);
  if (!preview && (!isPasswordConfigured() || !hasValidSession(request))) {
    return json({ authenticated: false, message: "Sign in to Command Center first." }, 401);
  }
  if (request.method === "POST" && !isSameOrigin(request)) {
    return json({ message: "Request not accepted." }, 403);
  }
  try {
    if (request.method === "GET") {
      const state = await readPickup(preview);
      return json({ enabled: state.enabled, revision: state.revision, arrivals: pickupQueue(state), checkedAt: new Date().toISOString() });
    }
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 1_000) return json({ message: "Request too large." }, 413);
    const raw = await request.text();
    if (raw.length > 1_000) return json({ message: "Request too large." }, 413);
    const input = JSON.parse(raw) as Record<string, unknown>;
    if (input?.action === "toggle" && typeof input.enabled === "boolean") {
      const state = await setPickupEnabled(input.enabled, preview);
      return json({ saved: true, enabled: state?.enabled, revision: state?.revision, arrivals: state ? pickupQueue(state) : [] });
    }
    if (input?.action === "coming_out") {
      const state = await markComingOut(input.id, preview);
      return json({ saved: true, enabled: state.enabled, revision: state.revision, arrivals: pickupQueue(state) });
    }
    if (input?.action === "delivered") {
      const state = await deliverArrival(input.id, preview);
      return json({ saved: true, enabled: state.enabled, revision: state.revision, arrivals: pickupQueue(state) });
    }
    return json({ message: "Invalid pickup action." }, 400);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_WAITING") return json({ message: "This car has already been acknowledged or cleared. Refresh the queue." }, 409);
    if (error instanceof Error && error.message === "NOT_FOUND") return json({ message: "This arrival has already been cleared." }, 409);
    console.error("Could not manage warm car pickup", error instanceof Error ? error.message : "error");
    return json({ message: "Pickup updates are temporarily unavailable." }, 503);
  }
}
export const config = {
  path: "/api/command/pickup",
  method: ["GET", "POST"],
  rateLimit: { action: "rate_limit", aggregateBy: "ip", windowSize: 60, windowLimit: 45 },
} satisfies Config;
