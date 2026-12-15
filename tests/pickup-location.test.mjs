import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const file = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("server enforces live trailer location, expiry and GPS proximity", () => {
  const server = file("netlify/functions/pickup.mts");
  const geo = file("netlify/lib/pickup-geo.mts");
  assert.match(server, /readStoredLocation\(\)/);
  assert.match(server, /!location \|\| expired/);
  assert.match(server, /verifyPickupPosition/);
  assert.match(server, /GPS_TOO_FAR/);
  assert.match(geo, /MAX_DISTANCE_METERS = 250/);
  assert.match(geo, /MAX_ACCURACY_METERS = 150/);
  assert.match(geo, /now - capturedAt > 90_000/);
  assert.match(geo, /Math\.sin\(dLat \/ 2\)/);
});

test("client asks for a fresh one-time GPS reading, provides directions and never tracks background", () => {
  const script = file("public/pickup/pickup.js");
  const html = file("public/pickup/index.html");
  assert.match(script, /navigator\.geolocation\.getCurrentPosition/);
  assert.match(script, /enableHighAccuracy: true, maximumAge: 0/);
  assert.match(script, /maps\/dir\/\?api=1&destination=/);
  assert.match(script, /distance > 250/);
  assert.doesNotMatch(script, /watchPosition|setInterval|setTimeout/);
  assert.match(html, /data-directions-link/);
  assert.match(html, /We do not save your GPS coordinates/);
});

test("arrival queue does not store customer GPS coordinates", () => {
  const queue = file("netlify/lib/pickup.mts");
  assert.doesNotMatch(queue, /^  (latitude|longitude|accuracy):/m);
});
