import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("pickup promotional links are hidden by default", () => {
  const page = read("app/page.tsx");
  assert.match(page, /className="hero-pickup-cta"[^>]*data-pickup-promo hidden/);
  assert.match(page, /className="pickup-after-order" data-pickup-promo hidden/);
  assert.match(read("app/globals.css"), /\[data-pickup-promo\]\[hidden\] \{ display: none !important; \}/);
});

test("public site uses just one availability request and fails closed", () => {
  const visibility = read("public/pickup-visibility.js");
  assert.match(visibility, /fetch\("\/api\/pickup"/);
  assert.doesNotMatch(visibility, /setInterval|setTimeout/);
  assert.match(visibility, /promotion.hidden = enabled !== true/);
  assert.match(visibility, /promotion.hidden = true/);
});

test("Netlify publishes the availability script and loads it from homepage", () => {
  const build = read("scripts/build-static-entry.mjs");
  assert.match(build, /pickup-visibility\.js\?v=1/);
  assert.match(build, /cp\("public\/pickup-visibility\.js"/);
});

test("Command Center checks only once on startup while pickup is off", () => {
  const js = read("public/command/pickup.js");
  assert.match(js, /if \(authorized && enabled\) timer = setInterval/);
  assert.match(js, /event.detail\?\.view === "pickup" && authorized && enabled/);
  assert.match(js, /!document.hidden && authorized && enabled/);
});
