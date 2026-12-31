(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const els = {
    products: $("[data-products]"), addons: $("[data-addons]"), drinks: $("[data-drinks]"),
    desserts: $("[data-desserts]"), extras: $("[data-extras]"),
    addonsSection: $("[data-addons-section]"), drinksSection: $("[data-drinks-section]"),
    dessertsSection: $("[data-desserts-section]"), comboContainer: $("[data-combo-container]"),
    baseChoice: $("[data-base-choice]"), potatoOnly: $("[data-potato-only]"),
    cooking: $("[data-cooking]"), cookingTitle: $("[data-cooking-title]"),
    cookingDetail: $("[data-cooking-detail]"), announcement: $("[data-announcement]"),
    updated: $("[data-last-updated]"), save: $("[data-save-image]"),
    dialog: $("[data-image-dialog]"), image: $("[data-image-preview]"),
    download: $("[data-image-download]"), imageStatus: $("[data-image-status]"),
    nativeShare: $("[data-image-native-share]"), shareLink: $("[data-share-link]")
  };
  if (!els.products) return;

  const spanish = new URLSearchParams(location.search).get("lang") === "es";
  const t = (en, es) => spanish ? es : en;
  if (spanish) {
    document.documentElement.lang = "es";
    const labels = {
      ".back": "← Inicio", "[data-refresh]": "↻ Actualizar", "[data-share-link]": "↗ Compartir menú",
      "[data-save-image]": "▣ Compartir / guardar imagen", ".heading-copy h1 small": "PAPAS RELLENAS AL ESTILO TEXAS",
      ".heading-copy p": "PORCIONES GRANDES. SABOR INTENSO. ESTILO TEXAS.",
      "[data-base-choice]": "PAPA AL HORNO O PAPAS FRITAS CON INGREDIENTES · MISMO PRECIO",
      "[data-potato-only]": "PAPAS RELLENAS AL HORNO", "[data-addons-section] h2": "EXTRAS",
      "[data-drinks-section] h2": "BEBIDAS", "[data-desserts-section] h2": "POSTRES",
      ".dialog-top strong": "LISTO PARA COMPARTIR", ".image-dialog p": "Comparte esta imagen o guárdala en tu teléfono.", "[data-image-native-share]": "Compartir imagen ↗", "[data-image-download]": "Descargar PNG", ".dialog-actions [data-image-close]": "Cerrar",
      ".order-button": "ORDENAR EN LÍNEA ↗", ".sync-note:not([data-translation-warning])": "Se actualiza cada 15 segundos. Escanea el código QR para consultar la disponibilidad actual.",
      "[data-loading]": "Cargando el menú…", "[data-last-updated]": "Consultando disponibilidad…"
    };
    for (const [selector, label] of Object.entries(labels)) { const el = $(selector); if (el) el.textContent = label; }
    const language = $("[data-language]");
    language.href = "/menu/"; language.textContent = "English";
  }
  const valid = x => x && typeof x.name === "string";
  const visible = arr => Array.isArray(arr) ? arr.filter(x => valid(x) && x.visible !== false) : [];
  const cents = value => { const n = Number(String(value || "").replace(/^\$/, "")); return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0; };
  const price = (value, lunch) => lunch?.enabled === true
    ? "$" + (Math.max(0, cents(value) - cents(lunch.reduction)) / 100).toFixed(2)
    : String(value || "");
  const dom = (tag, text = "", cls = "") => {
    const n = document.createElement(tag); n.textContent = text;
    if (cls) n.className = cls; return n;
  };
  let currentMenu = null;
  let lastSuccess = 0;
  let fingerprint = "";
  let pending = false;
  let preparedImage = null;
  let preparingImage = null;

  function createProduct(item, menu) {
    const sold = item.available === false;
    const cooking = menu.board?.tatersCooking === true && !sold;
    const fries = menu.friesEnabled !== false;
    const card = dom("article", "", "item" + (sold ? " is-sold-out" : cooking ? " is-cooking" : ""));
    const heading = dom("div", "", "item-name-price");
    heading.append(dom("h3", item.name), dom("strong", price(item.price, menu.lunchPricing), "item-price"));
    card.append(heading);
    if (item.description) card.append(dom("p", item.description, "item-description"));
    if (sold) card.append(dom("span", t("SOLD OUT", "AGOTADO"), "item-status"));
    else if (cooking) card.append(dom("span", fries ? t("FRIES ONLY · POTATOES COOKING", "SOLO PAPAS FRITAS · PAPAS EN PREPARACIÓN") : t("POTATOES COOKING", "PAPAS EN PREPARACIÓN"), "item-status"));
    return card;
  }
  function smallRow(item) {
    const row = dom("div", "", "mini-item" + (item.available === false ? " is-sold-out" : ""));
    row.append(dom("span", item.name), dom("strong", item.available === false ? t("SOLD OUT", "AGOTADO") : item.price));
    return row;
  }
  function smallSection(container, section, items) {
    container.replaceChildren(...items.map(smallRow));
    section.hidden = items.length === 0;
  }
  function menuCombos(menu, desserts) {
    const out = [];
    if (menu.drinksEnabled !== false && menu.combo?.enabled !== false && menu.combo) out.push(menu.combo);
    if (menu.drinksEnabled !== false && menu.cobblerCombo?.enabled !== false &&
        desserts.some(x => x.available !== false) && menu.cobblerCombo) out.push(menu.cobblerCombo);
    return out;
  }
  function render(menu) {
    $("[data-translation-warning]").hidden = !spanish || !menu.spanishIncomplete;
    const items = visible(menu.products);
    const fries = menu.friesEnabled !== false;
    const cooking = menu.board?.tatersCooking === true;
    els.baseChoice.hidden = !fries; els.potatoOnly.hidden = fries;
    els.cooking.hidden = !cooking;
    if (cooking) {
      els.cookingTitle.textContent = fries ? t("BAKED POTATOES COOKING · LOADED FRIES AVAILABLE", "PAPAS AL HORNO EN PREPARACIÓN · HAY PAPAS FRITAS") : t("POTATOES COOKING · TEMPORARILY UNAVAILABLE", "PAPAS EN PREPARACIÓN · NO DISPONIBLES");
      els.cookingDetail.textContent = menu.board?.cookingMessage || "";
    }
    const announcement = String(menu.board?.announcement || "").trim();
    els.announcement.textContent = announcement;
    els.announcement.hidden = !announcement;
    els.products.replaceChildren(...(items.length ? items.map(x => createProduct(x, menu))
      : [dom("p", t("No items currently listed. Check again shortly.", "No hay productos por el momento. Consulta de nuevo en breve."), "loading")]));
    const addons = visible(menu.addOns);
    const drinks = menu.drinksEnabled === false ? [] : visible(menu.drinks);
    const desserts = visible(menu.desserts);
    smallSection(els.addons, els.addonsSection, addons);
    smallSection(els.drinks, els.drinksSection, drinks);
    smallSection(els.desserts, els.dessertsSection, desserts);
    const combos = menuCombos(menu, desserts);
    els.comboContainer.replaceChildren(...combos.map(x => {
      const row = dom("div", "", "combo");
      row.append(dom("span", x.description || x.label || "Combo"), dom("strong", x.price || ""));
      return row;
    }));
    const schema = document.getElementById("menu-schema");
    if (schema) {
      const groups = [
        ["Loaded baked potatoes", items.map(i => ({...i, price:price(i.price, menu.lunchPricing)}))],
        ["Add-ons", addons], ["Drinks", drinks], ["Desserts", desserts],
        ["Combos", combos.map(i => ({name:i.description || i.label,price:i.price}))],
      ];
      schema.textContent = JSON.stringify({
        "@context":"https://schema.org", "@type":"Menu", "@id":"https://bigpapastaters.com/menu/#menu",
        name:"Big Papa's Texas Loaded Potatoes Menu", url:"https://bigpapastaters.com/menu/",
        hasMenuSection:groups.filter(([,group])=>group.length).map(([name,group])=>({
          "@type":"MenuSection",name,hasMenuItem:group.map(i=>({
            "@type":"MenuItem",name:i.name,...(i.description?{description:i.description}:{}),
            ...(i.available === false || cooking && name === "Loaded baked potatoes" && !fries ? {} : {offers:{"@type":"Offer",price:String(i.price).replace("$",""),priceCurrency:"USD"}})
          }))
        }))
      });
    }
    els.comboContainer.hidden = !combos.length;
    els.drinksSection.hidden = !drinks.length && !combos.length;
    els.extras.hidden = !addons.length && !drinks.length && !desserts.length && !combos.length;
    if (els.extras.hidden) els.extras.parentElement.hidden = true;
    else els.extras.parentElement.hidden = false;
  }
  function stamp(date) {
    return new Intl.DateTimeFormat(t("en-US", "es-MX"), {
      timeZone: "America/Chicago", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit"
    }).format(date) + " CT";
  }
  async function refresh(force = false) {
    if (pending || document.hidden) return;
    pending = true;
    try {
      const response = await fetch("/api/menu" + (spanish ? "?lang=es" : ""), { cache: "no-store" });
      if (!response.ok) throw new Error("Menu unavailable");
      const menu = await response.json();
      if (!menu || !Array.isArray(menu.products) || !menu.board) throw new Error("Invalid menu");
      const key = JSON.stringify(menu);
      const menuChanged = key !== fingerprint;
      if (force || menuChanged) { render(menu); fingerprint = key; }
      currentMenu = menu;
      lastSuccess = Date.now();
      if (menuChanged || !preparedImage || Date.now() - preparedImage.checkedAt > 45000) {
        preparedImage = null;
        void prepareImage(menu, lastSuccess);
      }
      els.updated.textContent = t("CHECKED ", "ACTUALIZADO ") + stamp(new Date(lastSuccess));
      els.updated.style.color = "";
      els.save.disabled = spanish && menu.spanishIncomplete === true;
    } catch (error) {
      els.updated.textContent = t("LIVE STATUS UNAVAILABLE — CHECK AT TRAILER", "DISPONIBILIDAD NO CONFIRMADA · CONSULTA EN EL REMOLQUE");
      els.updated.style.color = "#ffd37b";
      els.save.disabled = true; // Never produce a falsely current menu image.
      if (!lastSuccess && !els.products.querySelector(".item")) els.products.replaceChildren(dom("p", t("Unable to load the current menu. Try Refresh.", "No se pudo cargar el menú. Intenta actualizar."), "loading"));
    } finally { pending = false; }
  }

  // Produce a single complete, high-resolution image, rather than asking customers
  // to screenshot a long webpage. All text and prices are from the same live menu.
  const W = 1080, P = 44, GAP = 20, COL = (W - 2 * P - GAP) / 2;
  function wrap(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const result = []; let line = "";
    for (const word of words) {
      if (line && ctx.measureText(line + " " + word).width > maxWidth) { result.push(line); line = word; }
      else line = line ? line + " " + word : word;
    }
    if (line) result.push(line);
    return result;
  }
  function drawText(ctx, text, x, y, font, color, maxWidth, lineHeight) {
    ctx.font = font; ctx.fillStyle = color;
    const lines = wrap(ctx, text, maxWidth);
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
    return lines.length * lineHeight;
  }
  function titleRow(ctx, text, x, y, width, priceValue) {
    ctx.font = "bold 29px Georgia"; ctx.fillStyle = "#281b14";
    const priceWidth = 110;
    const lines = wrap(ctx, text.toUpperCase(), width - priceWidth - 8);
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * 32));
    ctx.font = "bold 29px Arial"; ctx.fillStyle = "#a93128"; ctx.textAlign = "right";
    ctx.fillText(priceValue, x + width, y);
    ctx.textAlign = "left";
    return lines.length * 32;
  }
  async function renderImage(menu) {
    const items = visible(menu.products);
    const addOns = visible(menu.addOns);
    const drinks = menu.drinksEnabled === false ? [] : visible(menu.drinks);
    const desserts = visible(menu.desserts);
    const combos = menuCombos(menu, desserts);
    const measure = document.createElement("canvas").getContext("2d");
    // Content-aware rows retain full ingredient descriptions even if menu grows.
    let rowHeights = [];
    for (let i = 0; i < items.length; i += 2) {
      let height = 0;
      for (const item of items.slice(i, i + 2)) {
        measure.font = "bold 29px Georgia";
        const nameLines = wrap(measure, item.name.toUpperCase(), COL - 130).length;
        measure.font = "23px Arial";
        const descriptionLines = wrap(measure, item.description || "", COL - 26).length;
        height = Math.max(height, 31 + nameLines * 32 + descriptionLines * 30 + 14 + (item.available === false || menu.board?.tatersCooking === true ? 34 : 0));
      }
      rowHeights.push(Math.max(158, height));
    }
    const itemsHeight = rowHeights.reduce((a, b) => a + b + 12, 0);
    const extraRows = Math.max(Math.ceil(addOns.length / 2), drinks.length + desserts.length + combos.length + 2);
    const extrasHeight = (addOns.length || drinks.length || desserts.length || combos.length)
      ? 75 + Math.max(150, extraRows * 32) + 32 : 0;
    const noticeHeight = menu.board?.tatersCooking || menu.board?.announcement ? 75 : 0;
    const headerHeight = 195 + noticeHeight;
    const height = Math.max(600, headerHeight + itemsHeight + extrasHeight + 110);
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = height;
    const c = canvas.getContext("2d");
    c.fillStyle = "#f8f1e5"; c.fillRect(0, 0, W, height);
    c.fillStyle = "#241913"; c.fillRect(0, 0, W, 146);
    c.fillStyle = "#c99a51"; c.fillRect(0, 143, W, 3);
    c.textBaseline = "top";
    let logoOffset = 0;
    try {
      const logo = new Image();
      logo.src = "/images/big-papas-logo.webp";
      await logo.decode();
      c.drawImage(logo, P, 17, 116, 116);
      logoOffset = 133;
    } catch { /* Display the business name even if the logo fails. */ }
    c.fillStyle = "#fff4da";
    c.font = "bold 49px Georgia"; c.fillText("BIG PAPA'S", P + logoOffset, 25);
    c.font = "bold 23px Arial"; c.fillStyle = "#f2cf96";
    c.fillText(t("TEXAS LOADED POTATOES", "PAPAS RELLENAS AL ESTILO TEXAS"), P + logoOffset, 83);
    c.font = "bold 16px Arial"; c.fillText(t("BIG PORTIONS. BOLD FLAVOR. TEXAS STYLE.", "PORCIONES GRANDES. SABOR INTENSO. ESTILO TEXAS."), P + logoOffset, 116);
    c.fillStyle = "#b03c2e"; c.fillRect(0, 146, W, 47);
    c.font = "bold 23px Arial"; c.fillStyle = "#fff7ed"; c.textAlign = "center";
    c.fillText(menu.friesEnabled !== false ? t("BAKED POTATO OR LOADED FRIES  ·  SAME PRICE", "PAPA AL HORNO O PAPAS FRITAS · MISMO PRECIO") : t("TEXAS-SIZED LOADED BAKED POTATOES", "PAPAS RELLENAS AL HORNO TAMAÑO TEXAS"), W / 2, 158);
    c.textAlign = "left";
    let y = 205;
    if (noticeHeight) {
      c.fillStyle = "#ffe1a9"; c.fillRect(P, y, W - 2 * P, 62);
      c.fillStyle = "#603023"; c.font = "bold 21px Arial";
      const text = menu.board?.tatersCooking ? (menu.friesEnabled !== false ? t("POTATOES COOKING · FRIES AVAILABLE", "PAPAS EN PREPARACIÓN · HAY PAPAS FRITAS") : t("POTATOES COOKING", "PAPAS EN PREPARACIÓN")) : String(menu.board?.announcement || "");
      c.fillText(text.slice(0, 75), P + 15, y + 18);
      y += 75;
    }
    for (let row = 0; row < rowHeights.length; row++) {
      const h = rowHeights[row];
      for (let col = 0; col < 2; col++) {
        const item = items[row * 2 + col];
        if (!item) continue;
        const x = P + col * (COL + GAP);
        c.fillStyle = "#fffdf7"; c.fillRect(x, y, COL, h);
        c.fillStyle = col ? "#c19448" : "#ad3a2c"; c.fillRect(x, y, 5, h);
        const xx = x + 16;
        const titleH = titleRow(c, item.name, xx, y + 16, COL - 30, price(item.price, menu.lunchPricing));
        c.font = "23px Arial"; c.fillStyle = "#55483d";
        const lines = wrap(c, item.description || "", COL - 35);
        lines.forEach((line, i) => c.fillText(line, xx, y + 20 + titleH + i * 30));
        if (item.available === false || menu.board?.tatersCooking === true) {
          c.font = "bold 20px Arial"; c.fillStyle = "#a33229";
          c.fillText(item.available === false ? t("SOLD OUT", "AGOTADO") : menu.friesEnabled !== false ? t("FRIES ONLY · POTATOES COOKING", "SOLO PAPAS FRITAS · PAPAS EN PREPARACIÓN") : t("POTATOES COOKING", "PAPAS EN PREPARACIÓN"),
            xx, y + h - 30, COL - 32);
        }
      }
      y += h + 12;
    }
    if (extrasHeight) {
      y += 12;
      c.fillStyle = "#ead9bd"; c.fillRect(P, y, W - 2 * P, extrasHeight - 17);
      const x1 = P + 18, x2 = P + 550;
      c.fillStyle = "#983a2d"; c.font = "bold 28px Georgia"; c.fillText(t("ADD-ONS", "EXTRAS"), x1, y + 14);
      c.fillText(t("DRINKS & DESSERTS", "BEBIDAS Y POSTRES"), x2, y + 14);
      let yy = y + 60;
      addOns.forEach((item, index) => {
        const x = x1 + (index % 2) * 245;
        const ry = yy + Math.floor(index / 2) * 32;
        c.font = "19px Arial"; c.fillStyle = "#30231b";
        c.fillText(item.name, x, ry, 157);
        c.font = "bold 19px Arial"; c.fillStyle = "#a0382c";
        c.fillText(item.available === false ? t("OUT", "AGOTADO") : item.price, x + 165, ry);
      });
      let rightY = y + 60;
      for (const item of [...drinks, ...desserts]) {
        c.font = "20px Arial"; c.fillStyle = "#30231b"; c.fillText(item.name, x2, rightY, 275);
        c.font = "bold 20px Arial"; c.fillStyle = "#a0382c"; c.textAlign = "right";
        c.fillText(item.available === false ? t("OUT", "AGOTADO") : item.price, W - P - 18, rightY); c.textAlign = "left";
        rightY += 32;
      }
      for (const item of combos) {
        c.font = "bold 19px Arial"; c.fillStyle = "#30231b";
        const comboText = String(item.description || item.label || "Combo");
        c.fillText(comboText, x2, rightY, 275);
        c.textAlign = "right"; c.fillStyle = "#a0382c";
        c.fillText(item.price || "", W - P - 18, rightY); c.textAlign = "left";
        rightY += 32;
      }
      y += extrasHeight;
    }
    c.fillStyle = "#241913"; c.fillRect(0, height - 93, W, 93);
    c.font = "bold 24px Arial"; c.fillStyle = "#f3cea0";
    c.fillText("BIGPAPASTATERS.COM/MENU", P, height - 69);
    c.font = "18px Arial"; c.fillStyle = "#f5e2c9";
    c.fillText(t("Menu checked ", "Menú actualizado ") + stamp(new Date(lastSuccess)), P, height - 36);
    c.textAlign = "right"; c.fillText(t("SCAN FOR CURRENT AVAILABILITY", "ESCANEA PARA VER DISPONIBILIDAD"), W - P, height - 36); c.textAlign = "left";
    return canvas.toDataURL("image/png");
  }

  async function prepareImage(menu, checkedAt) {
    if (preparingImage) return preparingImage;
    preparingImage = (async () => {
      try {
        const dataUrl = await renderImage(menu);
        // Convert the local canvas data URL without fetch(): CSP connect-src
        // only allows self, and data: fetches are blocked in some browsers.
        const binary = atob(dataUrl.split(",")[1]);
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        const blob = new Blob([bytes], { type: "image/png" });
        if (currentMenu === menu && lastSuccess === checkedAt) {
          preparedImage = {
            dataUrl, checkedAt,
            file: new File([blob], "big-papas-live-menu.png", { type: "image/png" })
          };
        }
      } catch (error) {
        console.warn("Menu image preparation unavailable", error);
      }
    })();
    try { await preparingImage; } finally { preparingImage = null; }
  }

  function imageIsReady() {
    return preparedImage && !els.save.disabled &&
      Date.now() - preparedImage.checkedAt < 60000;
  }

  function showImagePreview() {
    if (!preparedImage) {
      els.imageStatus.hidden = false;
      els.imageStatus.textContent = t("Preparing the image. Please try again shortly.", "Preparando la imagen. Intenta de nuevo en breve.");
      return;
    }
    els.image.src = preparedImage.dataUrl;
    els.download.href = preparedImage.dataUrl;
    if (els.nativeShare) els.nativeShare.hidden = !canShareImage();
    if (els.dialog?.showModal) els.dialog.showModal();
    else {
      const link = document.createElement("a");
      link.href = preparedImage.dataUrl;
      link.download = "big-papas-live-menu.png";
      link.click();
    }
  }

  function canShareImage() {
    try {
      return !!preparedImage && typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [preparedImage.file] });
    } catch { return false; }
  }

  // Native sharing must start directly inside the user's tap handler.
  function shareImage() {
    if (!imageIsReady()) {
      els.imageStatus.hidden = false;
      els.imageStatus.textContent =
        t("Checking your current menu before sharing. Tap Share / Save Image again.", "Verificando el menú. Pulsa Compartir / guardar imagen de nuevo.");
      void refresh(true);
      return;
    }
    if (canShareImage()) {
      const share = navigator.share({
        files: [preparedImage.file],
        title: "Big Papa's Texas Loaded Potatoes Menu",
        text: t("Here's Big Papa's menu! For current availability: https://bigpapastaters.com/menu/", "¡El menú de Big Papa’s! Disponibilidad actual: https://bigpapastaters.com/menu/?lang=es")
      });
      void share.catch(error => {
        if (error?.name !== "AbortError") showImagePreview();
      });
      return;
    }
    showImagePreview();
  }

  function shareLink() {
    const link = "https://bigpapastaters.com/menu/" + (spanish ? "?lang=es" : "");
    if (typeof navigator.share === "function") {
      void navigator.share({
        title: "Big Papa's live menu",
        text: "Here's the live Big Papa's menu — it updates when items sell out.",
        url: link
      }).catch(error => {
        if (error?.name !== "AbortError") copyMenuLink(link);
      });
    } else {
      void copyMenuLink(link);
    }
  }
  async function copyMenuLink(link) {
    try {
      await navigator.clipboard.writeText(link);
      els.imageStatus.hidden = false;
      els.imageStatus.textContent = t("Live menu link copied. Paste it into a text or message.", "Enlace copiado. Pégalo en un mensaje.");
    } catch {
      els.imageStatus.hidden = false;
      els.imageStatus.textContent = t("Share this link: ", "Comparte este enlace: ") + link;
    }
  }

  $("[data-refresh]")?.addEventListener("click", () => refresh(true));
  els.save?.addEventListener("click", shareImage);
  els.shareLink?.addEventListener("click", shareLink);
  els.nativeShare?.addEventListener("click", shareImage);
  document.querySelectorAll("[data-image-close]").forEach(x => x.addEventListener("click", () => els.dialog?.close()));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(true); });
  window.addEventListener("pageshow", () => refresh(true));
  refresh(true);
  setInterval(() => refresh(), 15000);
})();
