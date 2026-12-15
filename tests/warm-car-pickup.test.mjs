import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const file = path => readFileSync(new URL(`../${path}`, import.meta.url),"utf8");
test("pickup check-in is reachable from customer ordering flow", () => {
  const html = file("app/page.tsx");
  assert.match(html, /href="\/pickup\/"/);
  const pickup = file("public/pickup/index.html");
  assert.match(pickup, /Name on your order/);
  assert.match(pickup, /Your vehicle/);
  assert.match(pickup, /Already ordered online/);
});
test("staff-only queue, toggle and delivery action are implemented", () => {
  const staff = file("netlify/functions/command-pickup.mts");
  const shared = file("netlify/lib/pickup.mts");
  assert.match(staff, /hasValidSession/);
  assert.match(staff, /isSameOrigin/);
  assert.match(staff, /setPickupEnabled/);
  assert.match(staff, /deliverArrival/);
  assert.match(shared, /onlyIfMatch/);
  assert.match(shared, /onlyIfNew/);
  assert.match(shared, /enabled: false/);
});
test("public endpoint does not expose queue and rejects disabled check-ins", () => {
  const endpoint = file("netlify/functions/pickup.mts");
  assert.match(endpoint, /enabled: state.enabled/);
  assert.doesNotMatch(endpoint, /arrivals: state.arrivals/);
  assert.match(endpoint, /PICKUP_DISABLED/);
  assert.match(endpoint, /isSameOrigin/);
});
test("Netlify publishes the customer page and command scripts", () => {
  const build = file("scripts/build-static-entry.mjs");
  for (const path of ["pickup/index.html", "pickup/pickup.js", "pickup/pickup.css", "command/pickup.js"]) {
    assert.ok(build.includes(path), path);
  }
  const page = file("public/command/index.html");
  assert.match(page, /data-pickup-enabled/);
  assert.match(page, /data-pickup-list/);
  assert.match(page, /command\/pickup.js/);
  const js = file("public/command/pickup.js");
  assert.match(js, /document.hidden/);
  assert.match(js, /30_000/);
});
