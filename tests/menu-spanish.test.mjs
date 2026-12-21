import assert from "node:assert/strict";
import { test } from "node:test";
import { spanishMenu } from "../netlify/lib/menu-spanish.mts";
import { getDefaultMenuState } from "../netlify/lib/menu.mts";
test("known content translates locally without runtime translation services, preserving operational data", () => {
  const menu = getDefaultMenuState();
  menu.products[0].available = false;
  menu.lunchPricing = { enabled: true, reduction: "$2.00" };
  const before = structuredClone(menu);
  const es = spanishMenu(menu);
  assert.equal(es.spanishIncomplete, false);
  assert.equal(es.products[0].name, menu.products[0].name);
  assert.match(es.products[0].description, /cerdo deshebrado/);
  assert.equal(es.products[0].price, menu.products[0].price);
  assert.equal(es.products[0].available, false);
  assert.deepEqual(es.lunchPricing, menu.lunchPricing);
  assert.equal(es.drinks[0].name, "Agua");
  assert.deepEqual(menu, before);
});
test("unknown text remains visible and flagged rather than guessing", () => {
  const menu = getDefaultMenuState();
  menu.products[0].description = "Completely new recipe";
  const es = spanishMenu(menu);
  assert.equal(es.spanishIncomplete, true);
  assert.equal(es.products[0].description, menu.products[0].description);
});

test("existing translations survive price, availability and lunch price changes", () => {
  const menu = getDefaultMenuState();
  const before = spanishMenu(menu);
  menu.products[0].price = "$99.99";
  menu.products[0].available = false;
  menu.lunchPricing = { enabled: true, reduction: "$4.00" };
  const after = spanishMenu(menu);
  assert.equal(after.spanishIncomplete, false);
  assert.equal(after.products[0].description, before.products[0].description);
  assert.equal(after.products[0].price, "$99.99");
  assert.equal(after.products[0].available, false);
  assert.deepEqual(after.lunchPricing, menu.lunchPricing);
});
