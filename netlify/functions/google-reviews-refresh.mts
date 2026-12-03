import { refreshGoogleReviews } from "../lib/google-reviews.mjs";

export default async function handler() {
  try {
    const result = await refreshGoogleReviews();
    console.log("Daily Google reviews refreshed", {
      count: result.count,
      displayed: result.reviews.length,
      fetchedAt: result.fetchedAt,
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Daily Google review refresh failed", error);
    return new Response(null, { status: 503 });
  }
}
