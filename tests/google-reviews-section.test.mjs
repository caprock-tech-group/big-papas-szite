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
  assert.ok(html.indexOf('id="reviews"') < html.indexOf('className="order-callout"'));
  assert.match(html, /data-google-trust/);
  assert.match(html, /data-google-rating/);
  assert.doesNotMatch(html, /className="google-reviews-section"/);
  assert.match(file("public/google-reviews.js"), /reviews\.slice\(0, 3\)/);
  assert.match(html, /href=\{siteConfig.onlineOrderUrl\}/);
  assert.doesNotMatch(html, /5\.0 ★.*9 reviews/);
});
test("public website reads a server-only Windsor review snapshot", () => {
  const api = file("netlify/functions/google-reviews.mts");
  const lib = file("netlify/lib/google-reviews.mts");
  const job = file("netlify/functions/google-reviews-refresh.mts");
  const js = file("public/google-reviews.js");
  const build = file("scripts/build-static-entry.mjs");
  const redirects = file("netlify.toml");
  assert.match(api, /getGoogleReviewsForWebsite/);
  assert.match(api, /"Cache-Control": "no-store, max-age=0"/);
  assert.match(lib, /process\.env\.WINDSOR_API_KEY/);
  assert.match(lib, /connectors\.windsor\.ai\/google_my_business/);
  assert.match(lib, /select_accounts/);
  assert.match(lib, /getStore/);
  assert.match(lib, /MAX_AGE_MS/);
  assert.match(lib, /review_reviewer/);
  assert.match(lib, /review_comment/);
  assert.match(job, /refreshGoogleReviews/);
  assert.match(redirects, /\[functions\."google-reviews-refresh"\]/);
  assert.match(js, /fetch\("\/api\/google-reviews"/);
  assert.match(js, /review\.authorUrl/);
  assert.match(js, /review\.url/);
  assert.match(build, /google-reviews\.js\?v=2/);
  assert.match(build, /cp\("public\/google-reviews\.js", \x60\$\{netlifyOutputDirectory\}\/google-reviews\.js\x60\)/);
  assert.match(redirects, /from = "\/api\/google-reviews"/);
});
