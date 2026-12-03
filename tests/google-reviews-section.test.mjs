import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("homepage has a Google review section near the menu and real ordering CTA", () => {
  const html = file("app/page.tsx");
  assert.match(html, /id="reviews"/);
  assert.match(html, /data-google-review-cards/);
  assert.match(html, /data-google-read-link/);
  assert.ok(html.indexOf('id="reviews"') > html.indexOf('id="menu"'));
  assert.ok(html.indexOf('id="reviews"') < html.indexOf('id="schedule"'));
  assert.match(html, /href=\{siteConfig.onlineOrderUrl\}/);
  assert.doesNotMatch(html, /5\.0 ★.*9 reviews/);
});
test("website uses an authenticated server-side API and does not store review content", () => {
  const api = file("netlify/functions/google-reviews.mts");
  const js = file("public/google-reviews.js");
  const build = file("scripts/build-static-entry.mjs");
  const redirects = file("netlify.toml");
  assert.match(api, /process\.env\.GOOGLE_PLACES_API_KEY/);
  assert.match(api, /"X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri"/);
  assert.match(api, /"Cache-Control": "no-store, max-age=0"/);
  assert.match(js, /fetch\("\/api\/google-reviews"/);
  assert.match(js, /review\.authorUrl/);
  assert.match(js, /review\.url/);
  assert.match(build, /google-reviews\.js\?v=1/);
  assert.match(build, /"\/google-reviews\.js":/);
  assert.match(redirects, /from = "\/api\/google-reviews"/);
});
