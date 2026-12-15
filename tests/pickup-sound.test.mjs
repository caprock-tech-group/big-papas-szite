import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const file = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("pickup arrival alerts default to on, and staff can test sound", () => {
  const script = file("public/command/pickup.js");
  const html = file("public/command/index.html");
  assert.match(script, /let playingSound = true/);
  assert.match(script, /document\.addEventListener\("pointerdown"/);
  assert.match(script, /document\.addEventListener\("keydown"/);
  assert.match(script, /audio\.resume\(\)/);
  assert.match(script, /createDynamicsCompressor/);
  assert.match(script, /osc\.type = "square"/);
  assert.match(script, /pulse < 3/);
  assert.match(script, /data-pickup-test-sound/);
  assert.match(html, /data-pickup-sound aria-pressed="true"/);
  assert.match(html, /data-pickup-test-sound/);
  assert.match(html, /command\/pickup.js/);
});

test("new arrivals still alert while enabled and visible without background polling when off", () => {
  const script = file("public/command/pickup.js");
  assert.match(script, /if \(baselineReady && fresh.length\)/);
  assert.match(script, /if \(authorized && enabled\) timer = setInterval/);
  assert.match(script, /if \(!document.hidden\) void refresh\(\)/);
});
