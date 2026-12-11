import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("QR-friendly menu route is published with its static assets", () => {
  const build = read("scripts/build-static-entry.mjs");
  const conf = read("netlify.toml");
  assert.match(build, /cp\("public\/menu\/index\.html"/);
  assert.match(build, /cp\("public\/menu\/live-menu\.js"/);
  assert.match(build, /cp\("public\/menu\/live-menu\.css"/);
  assert.match(build, /"\/menu\/":/);
  assert.match(build, /"\/menu\/live-menu\.js":/);
  assert.match(conf, /from = "\/menu"/);
  assert.match(conf, /to = "\/menu\/"/);
});

test("menu reads same live source and respects stock, visibility, cooking and lunch pricing", () => {
  const script = read("public/menu/live-menu.js");
  assert.match(script, /fetch\("\/api\/menu"/);
  assert.match(script, /refreshInterval = 15000/);
  assert.match(script, /x\.visible !== false/);
  assert.match(script, /item\.available === false/);
  assert.match(script, /menu\.board\?\.tatersCooking/);
  assert.match(script, /menu\.friesEnabled !== false/);
  assert.match(script, /menu\.lunchPricing/);
  assert.match(script, /menu\.drinksEnabled === false/);
  assert.match(script, /menu\.cobblerCombo/);
  assert.match(script, /document\.addEventListener\("visibilitychange"/);
  assert.match(script, /MENU UNAVAILABLE/);
});

test("menu supports screenshot-friendly presentation without stale fixed prices", () => {
  const markup = read("public/menu/index.html");
  const css = read("public/menu/live-menu.css");
  const script = read("public/menu/live-menu.js");
  assert.match(markup, /data-share/);
  assert.match(markup, /data-products/);
  assert.match(markup, /data-last-updated/);
  assert.match(markup, /meta name="viewport"/);
  assert.match(css, /\.screenshot-mode/);
  assert.match(script, /searchParams\.set\("view", "poster"\)/);
  assert.doesNotMatch(markup, /\$18\.99/);
  const homepage = read("app/page.tsx");
  assert.match(homepage, /href="\/menu\/"/);
});

test("published menu assets contain no accidental literal newlines", () => {
  for (const file of ["public/menu/index.html", "public/menu/live-menu.js", "public/menu/live-menu.css"]) {
    assert.ok(!read(file).includes(String.raw`\n`), file + " contains a literal backslash-n");
  }
});
