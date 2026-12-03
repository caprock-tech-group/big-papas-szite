import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const file = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

test("homepage SEO targets actual service area and specialty", () => {
  const layout = file("app/layout.tsx");
  const config = file("app/site-config.ts");
  const page = file("app/page.tsx");
  assert.match(layout, /Loaded Baked Potatoes & Fries in Amarillo/);
  assert.match(config, /loaded baked potatoes, loaded fries/);
  assert.match(config, /Amarillo, Claude and the Texas Panhandle/);
  assert.match(page, /telephone: siteConfig.phone/);
  assert.match(page, /Big Papa&apos;s serves Texas-sized loaded baked potatoes/);
});

test("phone and FAQ are visible and don't invent permanent opening hours", () => {
  const page = file("app/page.tsx");
  const css = file("app/globals.css");
  assert.match(page, /id="faq"/);
  assert.match(page, /Where is Big Papa&apos;s food truck today/);
  assert.match(page, /Can I order online for pickup/);
  assert.match(page, /What hours are you open/);
  assert.match(page, /Our hours change based on each location and event/);
  assert.match(page, /tel:\$\{siteConfig.phone\}/);
  assert.match(css, /\.faq-section/);
});
