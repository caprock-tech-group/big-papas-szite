import { getStore } from "@netlify/blobs";

const STORE_NAME = "big-papas-google-reviews";
const STORE_KEY = "daily-reviews";
const WINDSOR_ACCOUNT_ID = "locations/3590388099716305256";
const MAPS_URL = "https://maps.google.com/maps?cid=6339204796454092546";
const MAX_AGE_MS = 30 * 60 * 60 * 1000;
const ERROR_RETRY_MS = 30 * 60 * 1000;
const MAX_REVIEWS = 6;

export type GoogleReview = {
  text: string;
  author: string;
  authorUrl: string | null;
  url: string;
  rating: number;
  publishedAt: string | null;
};

export type GoogleReviewsSnapshot = {
  available: boolean;
  source: "windsor";
  mapsUrl: string;
  rating: number | null;
  count: number | null;
  reviews: GoogleReview[];
  fetchedAt: string;
};

function store() {
  return getStore({ name: STORE_NAME, consistency: "strong" });
}

export async function readGoogleReviewsSnapshot(): Promise<GoogleReviewsSnapshot | null> {
  try {
    const data = await store().get(STORE_KEY, { type: "json" });
    if (!data || typeof data !== "object") return null;
    const value = data as Partial<GoogleReviewsSnapshot>;
    if (value.source !== "windsor" || typeof value.fetchedAt !== "string") return null;
    if (!Number.isFinite(Date.parse(value.fetchedAt))) return null;
    if (!Array.isArray(value.reviews)) return null;
    return value as GoogleReviewsSnapshot;
  } catch (error) {
    console.error("Google reviews cache could not be read", error);
    return null;
  }
}

function boundedText(value: unknown, length: number) {
  return typeof value === "string" ? value.trim().slice(0, length) : "";
}

function starRating(value: unknown): number | null {
  const names: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
  const number = typeof value === "string" ? names[value.toUpperCase()] ?? Number(value) : Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 5 ? number : null;
}

function numberInRange(value: unknown, maximum: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= maximum ? parsed : null;
}

function makeSnapshot(rows: Record<string, unknown>[]): GoogleReviewsSnapshot {
  if (!rows.length) throw new Error("Windsor returned no review rows");
  const first = rows[0];
  if (Object.values(first).some((value) => typeof value === "string"
    && /Uh-oh! These are not your real numbers|plan_not_allowed|upgrade your plan/i.test(value))) {
    throw new Error("Windsor account plan does not allow this read");
  }
  const reviews: GoogleReview[] = rows.flatMap((row) => {
    const text = boundedText(row.review_comment, 1400);
    const author = boundedText(row.review_reviewer, 100) || "Google reviewer";
    const rating = starRating(row.review_star_rating);
    const time = boundedText(row.review_create_time, 50);
    if (!text || !rating) return [];
    return [{
      text,
      author,
      authorUrl: null,
      // Windsor does not supply an individual review URL; link to the actual Google listing.
      url: MAPS_URL,
      rating,
      publishedAt: Number.isFinite(Date.parse(time)) ? time : null,
    }];
  });

  if (!reviews.length) throw new Error("Windsor returned no usable reviews");

  // Favor useful food/service detail, with recent reviews used to break ties.
  function relevance(review: GoogleReview) {
    const text = review.text.toLowerCase();
    let score = 0;
    for (const term of ["big hoss", "mac daddy", "chicken fried", "portion", "flavor", "service", "delicious", "smoked", "friendly"]) {
      if (text.includes(term)) score += 1;
    }
    return score;
  }

  reviews.sort((a, b) => {
    const score = relevance(b) - relevance(a);
    return score || Date.parse(b.publishedAt || "1970-01-01") - Date.parse(a.publishedAt || "1970-01-01");
  });
  const rating = numberInRange(first.review_average_rating_total, 5);
  const count = numberInRange(first.review_total_count, 1_000_000);
  return {
    available: true,
    source: "windsor",
    mapsUrl: MAPS_URL,
    rating,
    count,
    reviews: reviews.slice(0, MAX_REVIEWS),
    fetchedAt: new Date().toISOString(),
  };
}

export async function refreshGoogleReviews(): Promise<GoogleReviewsSnapshot> {
  const apiKey = process.env.WINDSOR_API_KEY?.trim();
  if (!apiKey) throw new Error("WINDSOR_API_KEY not configured");

  const url = new URL("https://connectors.windsor.ai/google_my_business");
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("fields", [
    "review_id", "review_reviewer", "review_star_rating", "review_comment",
    "review_create_time", "review_total_count", "review_average_rating_total",
  ].join(","));
  url.searchParams.set("select_accounts", WINDSOR_ACCOUNT_ID);
  url.searchParams.set("date_from", "2026-01-01");
  url.searchParams.set("_max_rows", "100");

  // Never log the complete URL: Windsor requires its API key in the query string.
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Windsor API returned HTTP ${response.status}`);
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > 1_000_000) {
    throw new Error("Windsor response exceeded size limit");
  }
  const raw = await response.text();
  if (Buffer.byteLength(raw, "utf8") > 1_000_000) throw new Error("Windsor response exceeded size limit");
  const body: unknown = JSON.parse(raw);
  if (!body || typeof body !== "object") throw new Error("Windsor returned invalid JSON");
  const record = body as Record<string, unknown>;
  if (record.error || record.code || record.status === "error") {
    throw new Error("Windsor returned an API error");
  }
  const rows = Array.isArray(body) ? body : record.data;
  if (!Array.isArray(rows)) throw new Error("Windsor did not return review rows");
  const snapshot = makeSnapshot(rows.filter((value): value is Record<string, unknown> =>
    !!value && typeof value === "object" && !Array.isArray(value)));
  await store().setJSON(STORE_KEY, snapshot);
  return snapshot;
}

export async function getGoogleReviewsForWebsite(): Promise<GoogleReviewsSnapshot | null> {
  const snapshot = await readGoogleReviewsSnapshot();
  const age = snapshot ? Date.now() - Date.parse(snapshot.fetchedAt) : Infinity;
  if (snapshot && age >= 0 && age < MAX_AGE_MS) return snapshot;
  try {
    return await refreshGoogleReviews();
  } catch (error) {
    console.error("Could not refresh Windsor Google reviews", error);
    if (snapshot && age >= 0 && age < MAX_AGE_MS + ERROR_RETRY_MS) return snapshot;
    return null;
  }
}

export { MAPS_URL };
