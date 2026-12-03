import type { Config } from "@netlify/functions";
import { getGoogleReviewsForWebsite, MAPS_URL } from "../lib/google-reviews.mjs";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Netlify-CDN-Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default async function handler(request: Request) {
  if (request.method !== "GET") return json({ message: "Method not allowed" }, 405);

  try {
    const reviews = await getGoogleReviewsForWebsite();
    return json(reviews ?? { available: false, mapsUrl: MAPS_URL });
  } catch (error) {
    console.error("Google reviews endpoint unavailable", error);
    return json({ available: false, mapsUrl: MAPS_URL }, 503);
  }
}

export const config = {
  path: "/api/google-reviews",
  method: "GET",
  rateLimit: {
    action: "rate_limit",
    aggregateBy: "ip",
    windowSize: 60,
    windowLimit: 30,
  },
} satisfies Config;
