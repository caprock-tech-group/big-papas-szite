(() => {
  "use strict";
  const section = document.querySelector("[data-google-reviews]");
  if (!section) return;
  const list = section.querySelector("[data-google-review-cards]");
  const rating = document.querySelector("[data-google-rating]");
  const readLinks = document.querySelectorAll("[data-google-read-link]");
  const status = section.querySelector("[data-google-reviews-status]");
  const FALLBACK_URL = "https://maps.google.com/maps?cid=6339204796454092546";

  const safeUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : null;
    } catch { return null; }
  };
  function a(text, href, className) {
    const link = document.createElement("a");
    link.textContent = text;
    link.href = safeUrl(href) || FALLBACK_URL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (className) link.className = className;
    return link;
  }

  function card(review) {
    const item = document.createElement("article");
    item.className = "google-review-card";
    const stars = document.createElement("p");
    stars.className = "google-review-stars";
    const n = Number(review.rating);
    stars.textContent = Number.isInteger(n) && n >= 1 && n <= 5 ? "★".repeat(n) : "★".repeat(5);
    stars.setAttribute("aria-label", `${n || 5} out of 5 stars`);
    const quote = document.createElement("blockquote");
    quote.textContent = review.text || "";
    const footer = document.createElement("div");
    footer.className = "google-review-card-footer";
    footer.append(a(review.author || "Google reviewer", review.authorUrl || review.url, "google-review-author"));
    if (review.publishedAt) {
      const time = document.createElement("time");
      time.dateTime = review.publishedAt;
      const date = new Date(review.publishedAt);
      if (Number.isFinite(date.getTime())) {
        time.textContent = new Intl.DateTimeFormat("en-US", {month: "short", year: "numeric"}).format(date);
        footer.append(time);
      }
    }
    const source = a("Read on Google Maps", review.url, "google-review-source");
    item.append(stars, quote, footer, source);
    return item;
  }

  async function loadReviews() {
    try {
      const response = await fetch("/api/google-reviews", { cache: "no-store" });
      if (!response.ok) throw new Error("Review service unavailable");
      const data = await response.json();
      if (!data.available) return;
      const link = safeUrl(data.mapsUrl) || FALLBACK_URL;
      readLinks.forEach((item) => { item.href = link; });
      if (Number.isFinite(data.rating) && Number.isInteger(data.count)) {
        rating.textContent = `${data.rating.toFixed(1)} ★ · ${data.count} Google reviews`;
        rating.hidden = false;
      }
      const reviews = Array.isArray(data.reviews)
        ? data.reviews.filter((r) => r && typeof r.text === "string" && safeUrl(r.url))
        : [];
      if (reviews.length) {
        list.replaceChildren(...reviews.slice(0, 3).map(card));
        list.hidden = false;
        if (status) status.hidden = true;
      }
    } catch {
      // The verified Google listing link remains available if the API is unconfigured or down.
    }
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void loadReviews();
      }
    }, { rootMargin: "250px" });
    observer.observe(document.querySelector("[data-google-trust]") || section);
  } else {
    void loadReviews();
  }
})();
