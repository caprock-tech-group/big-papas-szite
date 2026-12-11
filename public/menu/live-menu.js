(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const els = {
    products: $("[data-products]"),
    loading: $("[data-loading]"),
    addons: $("[data-addons]"),
    drinks: $("[data-drinks]"),
    desserts: $("[data-desserts]"),
    extras: $("[data-extras]"),
    addOnsSection: $("[data-addons-section]"),
    drinksSection: $("[data-drinks-section]"),
    dessertsSection: $("[data-desserts-section]"),
    comboContainer: $("[data-combo-container]"),
    baseChoice: $("[data-base-choice]"),
    potatoOnly: $("[data-potato-only]"),
    cooking: $("[data-cooking]"),
    cookingTitle: $("[data-cooking-title]"),
    cookingDetail: $("[data-cooking-detail]"),
    announcement: $("[data-announcement]"),
    lastUpdated: $("[data-last-updated]"),\n    headerTimestamp: $("[data-header-timestamp]"),
    shareTip: $("[data-share-tip]"),
  };
  if (!els.products) return;

  const refreshInterval = 15000;
  let revision = null;
  let fetching = false;
  let latestSuccess = null;
  let timer = null;

  const node = (tag, text = "", cls = "") => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const valid = (x) => x && typeof x === "object" && typeof x.name === "string";
  const visible = (xs) => Array.isArray(xs) ? xs.filter((x) => valid(x) && x.visible !== false) : [];
  const cents = (value) => {
    const n = Number(String(value || "").replace(/^\$/, ""));
    return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0;
  };
  function price(value, lunch) {
    if (!lunch || lunch.enabled !== true) return String(value || "");
    return "$" + (Math.max(0, cents(value) - cents(lunch.reduction)) / 100).toFixed(2);
  }
  const tag = (text, cls) => node("span", text, cls);
  function product(item, menu) {
    const soldOut = item.available === false;
    const cooking = menu.board?.tatersCooking === true && !soldOut;
    const friesEnabled = menu.friesEnabled !== false;
    const card = node("article", "", "item" + (soldOut ? " is-sold-out" : cooking ? " is-cooking" : ""));
    const topline = node("div", "", "item-topline");
    topline.append(node("span", item.eyebrow || "Loaded favorite", "item-type"));
    if (item.isNew) topline.append(tag("NEW", "new-pill"));
    const heading = node("div", "", "item-name-price");
    heading.append(node("h3", item.name), node("strong", price(item.price, menu.lunchPricing), "item-price"));
    card.append(topline, heading);
    if (item.description) card.append(node("p", item.description, "item-description"));
    if (soldOut) card.append(tag("SOLD OUT", "item-status"));
    else if (cooking) card.append(tag(friesEnabled
      ? "FRIES AVAILABLE · BAKED POTATOES COOKING"
      : "TEMPORARILY UNAVAILABLE · TATERS COOKING", "item-status"));
    return card;
  }
  function smallRow(item) {
    const row = node("div", "", "mini-item" + (item.available === false ? " is-sold-out" : ""));
    row.append(node("span", item.name), node("strong", item.available === false ? "SOLD OUT" : item.price));
    return row;
  }
  function renderSmall(target, section, items) {
    target.replaceChildren(...items.map(smallRow));
    section.hidden = items.length === 0;
  }
  function render(menu) {
    const items = visible(menu.products);
    const fries = menu.friesEnabled !== false;
    const cooking = menu.board?.tatersCooking === true;
    els.baseChoice.hidden = !fries;
    els.potatoOnly.hidden = fries;
    els.cooking.hidden = !cooking;
    if (cooking) {
      els.cookingTitle.textContent = fries
        ? "MORE BAKED POTATOES ARE COOKING"
        : "TATERS ARE COOKING — TEMPORARILY SOLD OUT";
      els.cookingDetail.textContent = menu.board?.cookingMessage ||
        (fries ? "Loaded fries are still available while the next batch cooks." : "Thanks for your patience. Check back shortly.");
    }
    const announcement = String(menu.board?.announcement || "").trim();
    els.announcement.hidden = !announcement;
    els.announcement.textContent = announcement;
    if (items.length) {
      els.products.replaceChildren(...items.map(item => product(item, menu)));
    } else {
      els.products.replaceChildren(node("p", "No menu items are currently listed. Check back shortly.", "loading-message"));
    }
    const addons = visible(menu.addOns);
    const drinks = menu.drinksEnabled === false ? [] : visible(menu.drinks);
    const desserts = visible(menu.desserts);
    renderSmall(els.addons, els.addOnsSection, addons);
    renderSmall(els.drinks, els.drinksSection, drinks);
    renderSmall(els.desserts, els.dessertsSection, desserts);

    const combos = [];
    if (menu.drinksEnabled !== false && menu.combo?.enabled !== false && menu.combo) combos.push(menu.combo);
    if (menu.drinksEnabled !== false && desserts.some(item => item.available !== false)
      && menu.cobblerCombo?.enabled !== false && menu.cobblerCombo) combos.push(menu.cobblerCombo);
    els.comboContainer.replaceChildren(...combos.map(item => {
      const row = node("div", "", "combo");
      row.append(node("span", item.description || item.label || "Combo"), node("strong", item.price || ""));
      return row;
    }));
    els.comboContainer.hidden = !combos.length;
    els.drinksSection.hidden = !drinks.length && !combos.length;
    els.extras.hidden = !addons.length && !drinks.length && !desserts.length && !combos.length;
  }
  function timestamp() {
    const time = new Date();
    return "MENU CHECKED " + new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit", hour12: true
    }).format(time).toUpperCase() + " CT";
  }
  async function refresh(force = false) {
    if (fetching || document.hidden) return;
    fetching = true;
    try {
      const response = await fetch("/api/menu", { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Menu temporarily unavailable");
      const menu = await response.json();
      if (!menu || !Array.isArray(menu.products) || !menu.board) throw new Error("Invalid menu payload");
      const fingerprint = JSON.stringify([
        menu.revision, menu.updatedAt, menu.products, menu.addOns, menu.drinks, menu.desserts,
        menu.friesEnabled, menu.drinksEnabled, menu.lunchPricing, menu.combo, menu.cobblerCombo,
        menu.board?.tatersCooking, menu.board?.cookingMessage, menu.board?.announcement
      ]);
      if (force || fingerprint !== revision) {
        render(menu);
        revision = fingerprint;
      }
      latestSuccess = Date.now();
      els.lastUpdated.textContent = timestamp();\n      if (els.headerTimestamp) els.headerTimestamp.textContent = timestamp();
      els.lastUpdated.classList.remove("offline");
    } catch {
      if (!latestSuccess) {
        els.products.replaceChildren(node("p",
          "Live availability couldn't load. Please refresh or check with our trailer team before ordering.",
          "loading-message"));
      }
      els.lastUpdated.textContent = "LIVE MENU UNAVAILABLE · LAST LOADED INFORMATION MAY BE OUTDATED";\n      if (els.headerTimestamp) els.headerTimestamp.textContent = els.lastUpdated.textContent;
      els.lastUpdated.classList.add("offline");
    } finally {
      fetching = false;
    }
  }
  function screenshotMode(enable) {
    document.body.classList.toggle("screenshot-mode", enable);
    els.shareTip.hidden = !enable;
    const button = $("[data-share]");
    if (button) button.setAttribute("aria-pressed", String(enable));
    const url = new URL(window.location.href);
    if (enable) url.searchParams.set("view", "poster");
    else url.searchParams.delete("view");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (enable) {
      window.scrollTo({ top: 0, behavior: "instant" });
      void refresh(true);
    }
  }
  $("[data-refresh]")?.addEventListener("click", () => { void refresh(true); });
  $("[data-share]")?.addEventListener("click", () => screenshotMode(!document.body.classList.contains("screenshot-mode")));
  $("[data-share-secondary]")?.addEventListener("click", () => screenshotMode(true));
  $("[data-close-share]")?.addEventListener("click", () => screenshotMode(false));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh(true);
  });
  window.addEventListener("pageshow", () => { void refresh(true); });
  const screenshotRequested = new URLSearchParams(window.location.search).get("view") === "poster";
  if (screenshotRequested) screenshotMode(true);
  void refresh(true);
  timer = setInterval(() => { void refresh(); }, refreshInterval);
})();
