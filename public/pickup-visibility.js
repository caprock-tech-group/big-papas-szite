(() => {
  "use strict";
  const promotions = [...document.querySelectorAll("[data-pickup-promo]")];
  if (!promotions.length) return;
  // Static pages start with links hidden. One availability lookup per page load,
  // never a recurring timer or polling task for public visitors.
  fetch("/api/pickup", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  })
    .then((response) => {
      if (!response.ok) throw new Error("Pickup status unavailable");
      return response.json();
    })
    .then(({ enabled }) => {
      for (const promotion of promotions) promotion.hidden = enabled !== true;
    })
    .catch(() => {
      // Fail closed on network/API errors. The separate customer check-in
      // page remains available by direct URL and checks the toggle itself.
      for (const promotion of promotions) promotion.hidden = true;
    });
})();