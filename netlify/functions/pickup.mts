import type { Config } from "@netlify/functions";
import { addArrival, readPickup } from "../lib/pickup.mjs";
import { isSameOrigin, json } from "../lib/location.mjs";

export default async function handler(request: Request) {
  const preview = process.env.CONTEXT === "deploy-preview" || new URL(request.url).hostname.startsWith("deploy-preview-");
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ message: "Method not allowed." }, 405, { Allow: "GET, POST" });
  }
  try {
    if (request.method === "GET") {
      const state = await readPickup(preview);
      // Never reveal ticket names or vehicle descriptions on a public endpoint.
      return json({ enabled: state.enabled });
    }
    if (!isSameOrigin(request)) return json({ message: "Request not accepted." }, 403);
    if (!(request.headers.get("content-type") || "").startsWith("application/json")) return json({ message: "Invalid request." }, 415);
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 1_200) return json({ message: "Request too large." }, 413);
    const raw = await request.text();
    if (raw.length > 1_200) return json({ message: "Request too large." }, 413);
    let input: Record<string, unknown>;
    try { input = JSON.parse(raw); } catch { return json({ message: "Check your name and vehicle description." }, 400); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return json({ message: "Invalid request." }, 400);
    // A hidden form field deters unsophisticated automated spam.
    if (input.website) return json({ received: true }, 200);
    if (typeof input.name !== "string" || input.name.trim().length < 2 ||
        typeof input.vehicle !== "string" || input.vehicle.trim().length < 3 ||
        input.name.length > 70 || input.vehicle.length > 90) {
      return json({ message: "Enter the name on your order and a short vehicle description." }, 422);
    }
    const arrival = await addArrival(input.name, input.vehicle, preview);
    return json({ received: true, checkedInAt: arrival.arrivedAt }, 201);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "PICKUP_DISABLED") return json({ enabled: false, message: "Car pickup check-in is not available right now. Please come to the window." }, 409);
    if (code === "ALREADY_CHECKED_IN") return json({ received: true, message: "You're already checked in. Please stay in your vehicle." });
    if (code === "QUEUE_FULL") return json({ message: "Our pickup queue is full. Please come to the window." }, 429);
    if (code === "INVALID_FIELDS") return json({ message: "Enter your order name and a short vehicle description." }, 422);
    console.error("Warm car check-in unavailable", error instanceof Error ? error.message : "error");
    return json({ message: "Check-in is temporarily unavailable. Please come to the window." }, 503);
  }
}
export const config = {
  path: "/api/pickup",
  method: ["GET", "POST"],
  rateLimit: { action: "rate_limit", aggregateBy: "ip", windowSize: 60, windowLimit: 12 },
} satisfies Config;
