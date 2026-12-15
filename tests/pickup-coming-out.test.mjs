import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const file = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("status token is generated securely, stored only as hash, and excluded from staff queue", () => {
  const lib = file("netlify/lib/pickup.mts");
  assert.match(lib, /randomBytes\(32\)\.toString\("base64url"\)/);
  assert.match(lib, /createHash\("sha256"\)/);
  assert.match(lib, /tokenHash/);
  assert.match(lib, /\.map\(\(\{ tokenHash: _secret, \.\.\.arrival \}\) => arrival\)/);
  assert.match(lib, /"waiting" \| "coming_out" \| "delivered"/);
  assert.match(lib, /export async function markComingOut/);
  assert.match(lib, /a\.status === "waiting"/);
});
test("authenticated staff action can acknowledge or deliver an arrival", () => {
  const api = file("netlify/functions/command-pickup.mts");
  const ui = file("public/command/pickup.js");
  assert.match(api, /hasValidSession/);
  assert.match(api, /input\?\.action === "coming_out"/);
  assert.match(ui, /action: "coming_out"/);
  assert.match(ui, /a\.status === "waiting"/);
  assert.match(ui, /✓ Delivered/);
});
test("customer status endpoint is private and returns only stage information", () => {
  const api = file("netlify/functions/pickup-status.mts");
  const create = file("netlify/functions/pickup.mts");
  assert.match(api, /customerPickupStatus/);
  assert.match(api, /isSameOrigin/);
  assert.match(api, /status: result\.status, updatedAt: result\.updatedAt/);
  assert.doesNotMatch(api, /arrival\.name|arrival\.vehicle/);
  assert.match(create, /statusToken: arrival\.token/);
  assert.match(file("netlify.toml"), /from = "\/api\/pickup\/status"/);
});
test("status follows the customer's browser only while active and visible", () => {
  const js = file("public/pickup/pickup.js");
  const html = file("public/pickup/index.html");
  assert.match(js, /STATUS_INTERVAL_MS = 30_000/);
  assert.match(js, /document\.hidden/);
  assert.match(js, /stopStatusPolling\(\)/);
  assert.match(js, /sessionStorage/);
  assert.match(js, /WE'RE ON OUR WAY!/);
  assert.match(js, /ENJOY YOUR TATERS!/);
  assert.match(html, /data-status-refresh/);
});
