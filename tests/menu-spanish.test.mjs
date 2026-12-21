import assert from "node:assert/strict";
import { test } from "node:test";
import { spanishMenu } from "../netlify/lib/menu-spanish.mts";
import { getDefaultMenuState } from "../netlify/lib/menu.mts";
test("known content translates without any AI or cache credentials, preserving operational data", async () => {
  const menu = getDefaultMenuState();
  menu.products[0].available = false;
  menu.lunchPricing = { enabled: true, reduction: "$2.00" };
  const before = structuredClone(menu);
  const es = await spanishMenu(menu, false);
  assert.equal(es.spanishIncomplete, false);
  assert.equal(es.products[0].name, menu.products[0].name);
  assert.match(es.products[0].description, /cerdo deshebrado/);
  assert.equal(es.products[0].price, menu.products[0].price);
  assert.equal(es.products[0].available, false);
  assert.deepEqual(es.lunchPricing, menu.lunchPricing);
  assert.equal(es.drinks[0].name, "Agua");
  assert.deepEqual(menu, before);
});
test("unknown text remains visible and flagged rather than guessing", async () => {
  const menu = getDefaultMenuState();
  menu.products[0].description = "Completely new recipe";
  const es = await spanishMenu(menu, false);
  assert.equal(es.spanishIncomplete, true);
  assert.equal(es.products[0].description, menu.products[0].description);
});
