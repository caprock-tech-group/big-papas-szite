import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("coin counter uses official coin weights and produces quantities not money values", () => {
  const js = read("public/command/coin-counter.js");
  for (const nominal of ["2.5", "5", "2.268", "5.67", "11.34", "8.1", "3.11"]) {
    assert.ok(js.includes(nominal), "Missing nominal weight " + nominal);
  }
  assert.match(js, /Math\.round\(rawCount\)/);
  assert.match(js, /coin\.label \+ ": " \+ count/);
  assert.doesNotMatch(js, /fetch\(|setInterval\(|localStorage\./);
});

test("counter is part of authenticated Command Center, with a homepage shortcut", () => {
  const html = read("public/command/index.html");
  const command = read("public/command/command.js");
  assert.match(html, /data-view="coins"/);
  assert.match(html, /data-nav="coins"/);
  assert.match(html, /data-go="coins"/);
  assert.match(html, /data-coin-tare/);
  assert.match(html, /coin-counter\.js\?v=2/);
  assert.match(command, /coins: \["Drawer closeout", "Coin counter"\]/);
});

test("static deploy serves coin counter without invoking functions", () => {
  const build = read("scripts/build-static-entry.mjs");
  assert.match(build, /"\/command\/coin-counter\.js": \{/);
  assert.match(build, /cp\("public\/command\/coin-counter\.js"/);
});

test("warn on questionable weights or mixed pennies, allow tare and clear", () => {
  const js = read("public/command/coin-counter.js");
  const html = read("public/command/index.html");
  assert.match(js, /tare > gross/);
  assert.match(js, /mismatch > 0\.22/);
  assert.match(js, /data-coin-clear/);
  assert.match(html, /Mixed old and new pennies/);
});

test("accepts scale readings in ounces, pounds, lb+oz, and grams with ounces default", () => {
  const html = read("public/command/index.html");
  const js = read("public/command/coin-counter.js");
  assert.match(html, /<option value="oz">Ounces \(oz\)<\/option>/);
  assert.match(html, /<option value="lb">Pounds \(lb\)<\/option>/);
  assert.match(html, /<option value="lb-oz">Pounds \+ ounces/);
  assert.match(html, /<option value="g">Grams \(g\)<\/option>/);
  assert.match(html, /data-coin-tare-oz/);
  assert.match(js, /GRAMS_PER_OUNCE = 28\.349523125/);
  assert.match(js, /GRAMS_PER_POUND = 453\.59237/);
  assert.match(js, /main \* GRAMS_PER_POUND \+ ounces \* GRAMS_PER_OUNCE/);
  assert.match(js, /unitsInput\.addEventListener\("change"/);
  assert.match(js, /tareOuncesInput\.addEventListener\("input"/);
  assert.match(js, /extra\.hidden = !split/);
});
