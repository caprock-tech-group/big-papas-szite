import { readFile, writeFile } from "node:fs/promises";
const path = new URL("../app/public-data.json", import.meta.url);
const saved = JSON.parse(await readFile(path, "utf8"));
const origin = "https://bigpapastaters.com";
async function fetchData(endpoint, validate) {
  const response = await fetch(origin + endpoint, {cache: "no-store", headers: {Accept: "application/json"}, signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error(endpoint + " HTTP " + response.status);
  const data = await response.json();
  if (!validate(data)) throw new Error(endpoint + " invalid response");
  return data;
}
const results = await Promise.allSettled([
  fetchData("/api/menu", m => Array.isArray(m.products) && m.board && ["addOns", "drinks", "desserts"].every(k => Array.isArray(m[k]))),
  fetchData("/api/calendar", c => c.configured === true && Array.isArray(c.events)),
]);
const [menu, calendar] = results;
if (menu.status === "fulfilled") {
  saved.menu = menu.value;
  for (const key of ["products", "addOns", "drinks", "desserts"]) saved.menu[key] = saved.menu[key].filter(i => i && i.visible !== false && typeof i.name === "string");
  saved.fetchedAt = new Date().toISOString();
} else console.warn("Using saved public menu:", menu.reason.message);
if (calendar.status === "fulfilled") saved.calendar = calendar.value;
else console.warn("Using saved public calendar (expired stops will be omitted):", calendar.reason.message);
await writeFile(path, JSON.stringify(saved, null, 2) + "\n");
