import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

import { createHash } from "node:crypto";
import { menuPage, schedulePage } from "./render-public-pages.mjs";
const siteUrl = "https://bigpapastaters.com";
const buildDate = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const menuHtml = await menuPage();
const scheduleHtml = await schedulePage();
const cateringHtml = (await readFile("public/catering/index.html", "utf8")).replace('name="catering-environment" value="preview"', `name="catering-environment" value="${process.env.CONTEXT === "production" ? "production" : "preview"}"`);
const thanksHtml = await readFile("public/catering/thanks/index.html", "utf8");
const serverModule = await import("../dist/server/index.js");
const response = await serverModule.default(new Request("http://localhost/"));

if (!response.ok) {
  throw new Error(`Could not prerender the homepage: ${response.status}`);
}

let html = await response.text();
html = html.replace(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/gi, "");
html = html.replace("</head>", '<link rel="preload" as="image" href="/assets/v1/big-hoss-hero-1774.webp" imagesrcset="/assets/v1/big-hoss-hero-480.webp 480w, /assets/v1/big-hoss-hero-768.webp 768w, /assets/v1/big-hoss-hero-1200.webp 1200w, /assets/v1/big-hoss-hero-1774.webp 1774w" imagesizes="100vw"></head>');
const stylesheetPattern = /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*\/?\s*>/gi;
const stylesheetLinks = [...html.matchAll(stylesheetPattern)];
const structuredDataScripts = html.match(
  /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
) ?? [];

for (const [tag, href] of stylesheetLinks) {
  if (!href.startsWith("/_next/")) continue;
  const css = await readFile(`dist/client${href}`, "utf8");
  html = html.replace(tag, `<style data-site-styles>${css}</style>`);
}

// This is a content-led one-page site. Shipping the fully rendered document avoids
// keeping a JavaScript server process alive just to deliver static marketing copy.
html = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
  .replace(/<link\b[^>]*rel="modulepreload"[^>]*\/?\s*>/gi, "")
  .replace(/<!--\$[^>]*-->|<!--\/\$-->/g, "");

html = html.replace(
  "</body>",
  `${structuredDataScripts.join("")}<script src="/live-location.js" defer></script><script src="/calendar-events.js" defer></script><script src="/public-menu.js?v=4" defer></script><script src="/google-reviews.js?v=2" defer></script><script src="/pickup-visibility.js?v=1" defer></script></body>`,
);

const binaryAssets = {};
for (const [pathname, filename, contentType] of [
  ["/images/big-hoss-hero.webp", "public/images/big-hoss-hero.webp", "image/webp"],
  ["/images/loaded-potato-lineup.webp", "public/images/loaded-potato-lineup.webp", "image/webp"],
  ["/images/big-papas-logo.webp", "public/images/big-papas-logo.webp", "image/webp"],
  ["/images/big-papas-gift-card.svg", "public/images/big-papas-gift-card.svg", "image/svg+xml; charset=utf-8"],
  ["/images/menu-board-icon-192.webp", "public/images/menu-board-icon-192.webp", "image/webp"],
  ["/images/menu-board-icon-512.webp", "public/images/menu-board-icon-512.webp", "image/webp"],
  ["/images/facebook-event-announcement.jpg", "public/images/facebook-event-announcement.jpg", "image/jpeg"],
  ["/images/facebook-event-big-hoss.jpg", "public/images/facebook-event-big-hoss.jpg", "image/jpeg"],
  ["/images/facebook-event-brand.jpg", "public/images/facebook-event-brand.jpg", "image/jpeg"],
  ["/images/facebook-menu-qr.svg", "public/images/facebook-menu-qr.svg", "image/svg+xml; charset=utf-8"],
]) {
  binaryAssets[pathname] = {
    body: (await readFile(filename)).toString("base64"),
    contentType,
  };
}

const textAssets = {
  "/pickup-visibility.js": {
    body: await readFile("public/pickup-visibility.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/": { body: html, contentType: "text/html; charset=utf-8", cacheControl: "no-cache" },
  "/index.html": { body: html, contentType: "text/html; charset=utf-8", cacheControl: "no-cache" },
  "/favicon.svg": {
    body: await readFile("public/favicon.svg", "utf8"),
    contentType: "image/svg+xml; charset=utf-8",
  },
  "/manifest.webmanifest": {
    body: await readFile("public/manifest.webmanifest", "utf8"),
    contentType: "application/manifest+json; charset=utf-8",
  },
  "/live-location.js": {
    body: await readFile("public/live-location.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/calendar-events.js": {
    body: await readFile("public/calendar-events.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/public-menu.js": {
    body: await readFile("public/public-menu.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/google-reviews.js": {
    body: await readFile("public/google-reviews.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/update": {
    body: await readFile("public/update/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/update/": {
    body: await readFile("public/update/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/update/index.html": {
    body: await readFile("public/update/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/update/admin.css": {
    body: await readFile("public/update/admin.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/update/admin.js": {
    body: await readFile("public/update/admin.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu": {
    body: menuHtml,
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu/": {
    body: menuHtml,
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu/index.html": {
    body: menuHtml,
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu/live-menu.css": {
    body: await readFile("public/menu/live-menu.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu/live-menu.js": {
    body: await readFile("public/menu/live-menu.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board": {
    body: await readFile("public/menu-board/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/": {
    body: await readFile("public/menu-board/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/index.html": {
    body: await readFile("public/menu-board/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/board.css": {
    body: await readFile("public/menu-board/board.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/board.js": {
    body: await readFile("public/menu-board/board.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/manifest.webmanifest": {
    body: await readFile("public/menu-board/manifest.webmanifest", "utf8"),
    contentType: "application/manifest+json; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-board/sw.js": {
    body: await readFile("public/menu-board/sw.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-admin": {
    body: await readFile("public/menu-admin/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/menu-admin/": {
    body: await readFile("public/menu-admin/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/menu-admin/index.html": {
    body: await readFile("public/menu-admin/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/menu-admin/admin.css": {
    body: await readFile("public/menu-admin/admin.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/menu-admin/admin.js": {
    body: await readFile("public/menu-admin/admin.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/event-planner": {
    body: await readFile("public/event-planner/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/event-planner/": {
    body: await readFile("public/event-planner/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/event-planner/index.html": {
    body: await readFile("public/event-planner/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/event-planner/planner.css": {
    body: await readFile("public/event-planner/planner.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/event-planner/planner.js": {
    body: await readFile("public/event-planner/planner.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command": {
    body: await readFile("public/command/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/command/": {
    body: await readFile("public/command/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/command/index.html": {
    body: await readFile("public/command/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/command/command.css": {
    body: await readFile("public/command/command.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/command.js": {
    body: await readFile("public/command/command.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/catering.js": {
    body: await readFile("public/command/catering.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  ...Object.fromEntries(await Promise.all(["quote-model.mjs","quote-builder.mjs"].map(async file=>["/command/"+file,{body:await readFile("public/command/"+file,"utf8"),contentType:"text/javascript; charset=utf-8",cacheControl:"no-cache"}]))),
  "/command/pickup.js": {
    body: await readFile("public/command/pickup.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/coin-counter.js": {
    body: await readFile("public/command/coin-counter.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/pickup": {
    body: await readFile("public/pickup/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/pickup/": {
    body: await readFile("public/pickup/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/pickup/index.html": {
    body: await readFile("public/pickup/index.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/pickup/pickup.css": {
    body: await readFile("public/pickup/pickup.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/pickup/pickup.js": {
    body: await readFile("public/pickup/pickup.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/print-menu.html": {
    body: await readFile("public/command/print-menu.html", "utf8"),
    contentType: "text/html; charset=utf-8",
    cacheControl: "no-store",
  },
  "/command/print-menu.css": {
    body: await readFile("public/command/print-menu.css", "utf8"),
    contentType: "text/css; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/print-menu.js": {
    body: await readFile("public/command/print-menu.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/command/print-menu-model.js": {
    body: await readFile("public/command/print-menu-model.js", "utf8"),
    contentType: "text/javascript; charset=utf-8",
    cacheControl: "no-cache",
  },
  "/robots.txt": {
    body: `User-agent: *\nAllow: /\nDisallow: /menu-board/\nDisallow: /menu-admin/\nDisallow: /event-planner/\nDisallow: /command/\nDisallow: /update/\nSitemap: ${siteUrl}/sitemap.xml\n`,
    contentType: "text/plain; charset=utf-8",
  },
  "/sitemap.xml": {
    body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/","/menu/","/catering/","/schedule/"].map(path => `<url><loc>${siteUrl}${path}</loc><lastmod>${buildDate}</lastmod></url>`).join("")}</urlset>\n`,
    contentType: "application/xml; charset=utf-8",
  },
};

// Register newly published pages and content-hash public JS. Keep original
// paths available for existing links and operational pages.
for (const [route, body] of [["/catering/",cateringHtml],["/catering/thanks/",thanksHtml],["/schedule/",scheduleHtml]]) {
  for (const key of [route, route.slice(0,-1), route+"index.html"])
    textAssets[key] = {body,contentType:"text/html; charset=utf-8",cacheControl:"no-cache"};
}
for(const path of ["/local-pages.css","/schedule/schedule.js"]) {
  textAssets[path] = {body:await readFile("public"+path,"utf8"),contentType:path.endsWith(".js")?"text/javascript; charset=utf-8":"text/css; charset=utf-8",cacheControl:"no-cache"};
}
for (const name of await readdir("public/assets/v1")) {
  binaryAssets["/assets/v1/"+name] = {body:(await readFile("public/assets/v1/"+name)).toString("base64"),contentType:"image/webp",cacheControl:"public, max-age=31536000, immutable"};
}
for(const path of ["/live-location.js","/calendar-events.js","/public-menu.js","/google-reviews.js","/pickup-visibility.js","/menu/live-menu.js","/schedule/schedule.js"]) {
  const asset=textAssets[path];
  const hash=createHash("sha256").update(asset.body).digest("hex").slice(0,16);
  const versioned="/assets/js/"+hash+"/"+path.split("/").at(-1);
  textAssets[versioned]={...asset,cacheControl:"public, max-age=31536000, immutable"};
  for(const route of ["/","/index.html","/menu/","/menu","/menu/index.html","/schedule/","/schedule","/schedule/index.html"]) {
    const doc=textAssets[route];
    doc.body=doc.body.replaceAll(new RegExp('src="'+path.replaceAll(".","\\.")+'(?:\\?[^"]*)?"',"g"),'src="'+versioned+'"');
  }
}
html=textAssets["/"].body;

const netlifyOutputDirectory = "netlify-dist";
const notFoundHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#161412">
    <title>Page not found | Big Papa's Texas Loaded Potatoes</title>
    <link rel="icon" href="/favicon.svg">
    <style>
      :root { color-scheme: dark; font-family: Arial, Helvetica, sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 2rem; color: #f7efd9; background: #161412; }
      main { width: min(42rem, 100%); text-align: center; padding: clamp(2rem, 7vw, 4rem); border: 1px solid #a8854f; background: #211e1a; box-shadow: 0 1.25rem 4rem rgba(0, 0, 0, .35); }
      img { width: 8rem; height: 8rem; object-fit: contain; }
      p { margin: 1rem auto; max-width: 32rem; color: #d8c9aa; font-size: 1.05rem; line-height: 1.65; }
      .eyebrow { color: #dfb864; font-size: .78rem; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; }
      h1 { margin: .5rem 0 1rem; font-family: Georgia, 'Times New Roman', serif; font-size: clamp(2.5rem, 8vw, 4.5rem); line-height: .95; }
      a { display: inline-block; margin-top: 1rem; padding: .9rem 1.2rem; color: #fff7e6; background: #bd382b; border: 1px solid #d96a58; font-weight: 800; letter-spacing: .08em; text-decoration: none; text-transform: uppercase; }
      a:hover, a:focus-visible { background: #d04938; }
    </style>
  </head>
  <body>
    <main>
      <img src="/images/big-papas-logo.webp" alt="Big Papa's Texas Loaded Potatoes">
      <p class="eyebrow">Wrong turn, partner</p>
      <h1>This page rolled on.</h1>
      <p>Head back to Big Papa's and find something worth loading up.</p>
      <a href="/">Back to Big Papa's</a>
    </main>
  </body>
</html>`;

await rm(netlifyOutputDirectory, { recursive: true, force: true });
await mkdir(`${netlifyOutputDirectory}/images`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/update`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/menu-board`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/menu`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/menu-admin`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/event-planner`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/command`, { recursive: true });
await mkdir(`${netlifyOutputDirectory}/pickup`, { recursive: true });

await Promise.all([
  writeFile(`${netlifyOutputDirectory}/index.html`, html),
  writeFile(`${netlifyOutputDirectory}/404.html`, notFoundHtml),
  writeFile(`${netlifyOutputDirectory}/robots.txt`, textAssets["/robots.txt"].body),
  writeFile(`${netlifyOutputDirectory}/sitemap.xml`, textAssets["/sitemap.xml"].body),
  cp("public/favicon.svg", `${netlifyOutputDirectory}/favicon.svg`),
  cp("public/manifest.webmanifest", `${netlifyOutputDirectory}/manifest.webmanifest`),
  cp("public/live-location.js", `${netlifyOutputDirectory}/live-location.js`),
  cp("public/calendar-events.js", `${netlifyOutputDirectory}/calendar-events.js`),
  cp("public/update/index.html", `${netlifyOutputDirectory}/update/index.html`),
  cp("public/update/admin.css", `${netlifyOutputDirectory}/update/admin.css`),
  cp("public/update/admin.js", `${netlifyOutputDirectory}/update/admin.js`),
  cp("public/menu/index.html", `${netlifyOutputDirectory}/menu/index.html`),
  cp("public/menu/live-menu.css", `${netlifyOutputDirectory}/menu/live-menu.css`),
  cp("public/menu/live-menu.js", `${netlifyOutputDirectory}/menu/live-menu.js`),
  cp("public/menu-board/index.html", `${netlifyOutputDirectory}/menu-board/index.html`),
  cp("public/menu-board/board.css", `${netlifyOutputDirectory}/menu-board/board.css`),
  cp("public/menu-board/board.js", `${netlifyOutputDirectory}/menu-board/board.js`),
  cp("public/menu-board/manifest.webmanifest", `${netlifyOutputDirectory}/menu-board/manifest.webmanifest`),
  cp("public/menu-board/sw.js", `${netlifyOutputDirectory}/menu-board/sw.js`),
  cp("public/menu-admin/index.html", `${netlifyOutputDirectory}/menu-admin/index.html`),
  cp("public/menu-admin/admin.css", `${netlifyOutputDirectory}/menu-admin/admin.css`),
  cp("public/menu-admin/admin.js", `${netlifyOutputDirectory}/menu-admin/admin.js`),
  cp("public/event-planner/index.html", `${netlifyOutputDirectory}/event-planner/index.html`),
  cp("public/event-planner/planner.css", `${netlifyOutputDirectory}/event-planner/planner.css`),
  cp("public/event-planner/planner.js", `${netlifyOutputDirectory}/event-planner/planner.js`),
  cp("public/command/index.html", `${netlifyOutputDirectory}/command/index.html`),
  cp("public/command/command.css", `${netlifyOutputDirectory}/command/command.css`),
  cp("public/command/command.js", `${netlifyOutputDirectory}/command/command.js`),
  cp("public/command/catering.js", `${netlifyOutputDirectory}/command/catering.js`),
  ...["quote-model.mjs","quote-builder.mjs"].map(file=>cp("public/command/"+file,`${netlifyOutputDirectory}/command/${file}`)),
  cp("public/command/pickup.js", `${netlifyOutputDirectory}/command/pickup.js`),
  cp("public/command/coin-counter.js", `${netlifyOutputDirectory}/command/coin-counter.js`),
  cp("public/pickup/index.html", `${netlifyOutputDirectory}/pickup/index.html`),
  cp("public/pickup/pickup.css", `${netlifyOutputDirectory}/pickup/pickup.css`),
  cp("public/pickup/pickup.js", `${netlifyOutputDirectory}/pickup/pickup.js`),
  ...["print-menu.html", "print-menu.css", "print-menu.js", "print-menu-model.js"].map((file) => cp(`public/command/${file}`, `${netlifyOutputDirectory}/command/${file}`)),
  cp("public/public-menu.js", `${netlifyOutputDirectory}/public-menu.js`),
  cp("public/google-reviews.js", `${netlifyOutputDirectory}/google-reviews.js`),
  cp("public/pickup-visibility.js", `${netlifyOutputDirectory}/pickup-visibility.js`),
  cp("public/images/big-hoss-hero.webp", `${netlifyOutputDirectory}/images/big-hoss-hero.webp`),
  cp("public/images/loaded-potato-lineup.webp", `${netlifyOutputDirectory}/images/loaded-potato-lineup.webp`),
  cp("public/images/big-papas-logo.webp", `${netlifyOutputDirectory}/images/big-papas-logo.webp`),
  cp("public/images/big-papas-gift-card.svg", `${netlifyOutputDirectory}/images/big-papas-gift-card.svg`),
  cp("public/images/menu-board-icon-192.webp", `${netlifyOutputDirectory}/images/menu-board-icon-192.webp`),
  cp("public/images/menu-board-icon-512.webp", `${netlifyOutputDirectory}/images/menu-board-icon-512.webp`),
  cp("public/images/facebook-event-announcement.jpg", `${netlifyOutputDirectory}/images/facebook-event-announcement.jpg`),
  cp("public/images/facebook-event-big-hoss.jpg", `${netlifyOutputDirectory}/images/facebook-event-big-hoss.jpg`),
  cp("public/images/facebook-event-brand.jpg", `${netlifyOutputDirectory}/images/facebook-event-brand.jpg`),
  cp("public/images/facebook-menu-qr.svg", `${netlifyOutputDirectory}/images/facebook-menu-qr.svg`),
]);

// These generated files must exist in the actual Netlify publish directory.
await writeFile(netlifyOutputDirectory+"/menu/index.html", textAssets["/menu/"].body);
for(const route of ["/catering/","/catering/thanks/","/schedule/"]) {
  await mkdir(netlifyOutputDirectory+route,{recursive:true});
  await writeFile(netlifyOutputDirectory+route+"index.html", textAssets[route].body);
}
await cp("public/assets",netlifyOutputDirectory+"/assets",{recursive:true});
for(const path of ["/local-pages.css","/schedule/schedule.js",...Object.keys(textAssets).filter(path=>path.startsWith("/assets/js/"))]) {
  await mkdir(netlifyOutputDirectory+path.slice(0,path.lastIndexOf("/")),{recursive:true});
  await writeFile(netlifyOutputDirectory+path,textAssets[path].body);
}

const runtime = `const TEXT_ASSETS = ${JSON.stringify(textAssets)};
const BINARY_ASSETS = ${JSON.stringify(binaryAssets)};

const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'; frame-src https://www.openstreetmap.org; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY"
};

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function handler(request) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { ...SECURITY_HEADERS, Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const pathname = new URL(request.url).pathname;
  if (pathname === "/facebook" || pathname === "/facebook/") {
    return Response.redirect("https://www.facebook.com/bigpapastaters", 302);
  }
  const textAsset = TEXT_ASSETS[pathname];
  const binaryAsset = BINARY_ASSETS[pathname];
  let responseHeaders = SECURITY_HEADERS;
  if (pathname.startsWith("/update") || pathname.startsWith("/menu-admin") || pathname.startsWith("/event-planner") || pathname.startsWith("/command")) {
    responseHeaders = {
      ...SECURITY_HEADERS,
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests",
      "X-Robots-Tag": "noindex, nofollow, noarchive"
    };
  } else if (pathname.startsWith("/menu-board")) {
    responseHeaders = {
      ...SECURITY_HEADERS,
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'; upgrade-insecure-requests",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Robots-Tag": "noindex, nofollow, noarchive"
    };
    if (pathname === "/menu-board/sw.js") responseHeaders["Service-Worker-Allowed"] = "/menu-board/";
  }

  if (!textAsset && !binaryAsset) {
    return new Response(request.method === "HEAD" ? null : "Not Found", {
      status: 404,
      headers: { ...responseHeaders, "Cache-Control": "no-cache", "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const asset = textAsset || binaryAsset;
  const body = request.method === "HEAD"
    ? null
    : binaryAsset
      ? decodeBase64(binaryAsset.body)
      : textAsset.body;

  return new Response(body, {
    status: 200,
    headers: {
      ...responseHeaders,
      "Cache-Control": asset.cacheControl || "public, max-age=3600",
      "Content-Type": asset.contentType
    }
  });
}

export default { fetch: handler };
`;

await writeFile("dist/index.js", runtime);
