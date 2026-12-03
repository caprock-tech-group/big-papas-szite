import type { Config } from "@netlify/functions";

const PLACE_ID = "ChIJH3GUqtAlAYcRAj8ZAy1h-Vc";
const MAPS_URL = "https://maps.google.com/maps?cid=6339204796454092546";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // Google Places review content should not be saved or redistributed as a permanent cache.
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export default async function handler(request: Request) {
  if (request.method !== "GET") return json({ message: "Method not allowed" }, 405);

  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return json({ available: false, mapsUrl: MAPS_URL });

  try {
    const response = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(PLACE_ID)}`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri",
          "Accept-Language": "en-US",
        },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) {
      console.error("Google Places review lookup failed", response.status);
      return json({ available: false, mapsUrl: MAPS_URL }, 503);
    }
    const place = await response.json();
    const reviews = Array.isArray(place.reviews)
      ? place.reviews.slice(0, 5).filter((review: any) =>
          typeof review?.text?.text === "string"
          && review.text.text.trim()
          && typeof review?.googleMapsUri === "string"
          && review.googleMapsUri.startsWith("https://")
        ).map((review: any) => ({
          text: review.text.text.slice(0, 1200),
          rating: Number(review.rating) || null,
          publishedAt: review.publishTime || null,
          author: review.authorAttribution?.displayName || "Google reviewer",
          authorUrl: typeof review.authorAttribution?.uri === "string"
            && review.authorAttribution.uri.startsWith("https://")
            ? review.authorAttribution.uri : null,
          url: review.googleMapsUri,
        }))
      : [];

    return json({
      available: true,
      rating: Number.isFinite(Number(place.rating)) ? Number(place.rating) : null,
      count: Number.isInteger(place.userRatingCount) ? place.userRatingCount : null,
      mapsUrl: typeof place.googleMapsUri === "string"
        && place.googleMapsUri.startsWith("https://")
        ? place.googleMapsUri : MAPS_URL,
      reviews,
    });
  } catch (error) {
    console.error("Google Places review lookup unavailable", error);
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
