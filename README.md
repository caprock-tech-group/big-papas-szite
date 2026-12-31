# Big Papa's Texas Loaded Potatoes

Production website for Big Papa's Texas Loaded Potatoes, built with the vinext/Next.js App Router toolchain and ready for either ChatGPT Sites or Netlify.

## Local development

```bash
npm install
npm run dev
```

Run the production checks with:

```bash
npm run check
npm run build
```

## Deploy on Netlify

This repository includes `netlify.toml`, so Netlify can detect the production settings automatically:

- Build command: `npm run build:netlify`
- Publish directory: `netlify-dist`
- Required environment variable: `LOCATION_ADMIN_PASSWORD` (a private shared password of at least 12 characters)
- Facebook automation variables: `FACEBOOK_PAGE_ID` and `FACEBOOK_PAGE_ACCESS_TOKEN`
- Optional Facebook variable: `FACEBOOK_GRAPH_API_VERSION` (defaults to `v25.0`)

Import the repository from GitHub and select **Deploy**. Netlify will rebuild and publish the site after every push to the production branch.

Canonical URLs, structured data and sitemap always use https://bigpapastaters.com, including Deploy Previews.

The build fetches the production public menu and Google Calendar APIs before rendering the home, menu and schedule HTML. If an API is unavailable it uses the last committed public snapshot, removes expired events, and keeps runtime refreshes enabled. A new deploy is needed to refresh crawlable HTML between menu/calendar changes; browser JavaScript updates immediately from the APIs. Netlify Forms detection must remain enabled for the catering quote form. Test it on a Deploy Preview before merging. Versioned WebP assets are stored under /assets/v1 (use a new version directory when replacing these); public scripts are content-hashed by the build.

Add `LOCATION_ADMIN_PASSWORD` in Netlify's environment-variable settings and keep it out of the repository. Trigger a new production deploy after adding or changing it so the location functions receive the value.

## Live truck location

The public homepage checks `/api/location` once a minute and displays the current truck pin when one is active. The shared private updater lives at `/update/` and supports:

- a one-time phone location lookup after the truck is parked;
- an optional stop name, serving hours, and customer note;
- automatic expiration after 4, 8, or 12 hours;
- immediate removal of the public pin.

The location is stored in Netlify Blobs and persists across deploys. The updater does not track the phone in the background.

## Facebook auto-posting

Publishing a live pin also creates a post on the connected Big Papa's Facebook Page. Updating an active pin edits that post instead of creating a duplicate. Choosing **We're closed** marks the post closed, and a scheduled Netlify function checks every 15 minutes for expired pins so their posts are closed automatically.

Google Calendar event announcements publish once during the 24 hours before a stop and only between 8:00 AM and 9:00 PM Central. The automation rotates three branded images, uses event-specific copy, and sends customers to one schedule link. It intentionally avoids a repetitive three-hour reminder post; the separate live-location post still announces when the trailer actually opens.

The public map is intentionally independent: a Facebook error never prevents the location from going live. The private updater shows the connection status and offers a safe retry. If a new-post request times out with an uncertain result, the updater first asks an operator to confirm that Facebook did not publish it, preventing an accidental duplicate.

Create a Meta app with access to the Facebook Page, obtain a Page access token that can publish Page posts, and add these values in Netlify as secret environment variables with the Functions scope:

- `FACEBOOK_PAGE_ID`
- `FACEBOOK_PAGE_ACCESS_TOKEN`

The optional `FACEBOOK_EVENT_IMAGE_URLS` variable accepts a comma-separated list of HTTPS image URLs. When it is omitted, the site rotates its bundled announcement, Big Hoss, and logo artwork automatically. The older single `FACEBOOK_EVENT_IMAGE_URL` variable remains supported.

Never commit the Page access token or paste it into issues, pull requests, or chat. Trigger a new production deploy after adding or rotating either value.

For the convenient updater address, add `update.bigpapastaters.com` as a Netlify domain alias and create a Squarespace DNS CNAME named `update` that points to `bigpapaswebsite.netlify.app`. Requests to that subdomain are redirected to the secure updater on the main domain.

## Content updates

Business links, service area, and menu items are centralized in `app/site-config.ts`.

- Online ordering is configured through the live SkyTab portal in `onlineOrderUrl`.
- The optimized official logo and food photography live in `public/images`.
- Current stop information falls back to the live `@bigpapastaters` Facebook page whenever no unexpired location pin is active.

The site does not collect visitor data, set marketing cookies, or accept payments directly.

### Spanish menu maintenance

The QR menu (`/menu/?lang=es`) and the Command Center's Spanish print menu read the same live prices, availability and products as the English menu. Spanish copy is curated in `netlify/lib/menu-spanish.mts`; no AI API or separate translation cache is used. When approving a new item, add its exact English description (and Spanish equivalent) to the dictionary before publishing the matching item through the authenticated Command Center. Review new extras, announcements, or combo wording the same way. Product names remain unchanged so they match SkyTab. Price, stock and visibility changes require no translation edit. Unknown visible text is kept in English and flagged, rather than guessed. Run the Spanish menu tests when changing the dictionary.


## Catering inquiries

Netlify Forms keeps the original verified catering submissions, while the signed Netlify `formSubmitted` event handler in `catering-intake.mts` adds production website inquiries to a separate private Blobs workflow ledger. The form uses a source and deploy-context marker, and identical submissions are deduplicated to make event retries safe. A subsequent status or note change never modifies the source form. Older submissions can be manually entered through Command Center → Catering after logging in; customer data must not be added to the public demo.

Set up email notifications at Netlify → Forms → Submission notifications for `catering-quote`, using the approved business recipient, and confirm ownership if Netlify requests it. Keep this separate from the dashboard so that original requests remain available even if the event handler is temporarily unavailable.

The dashboard checks unread counts every 45 seconds while Command Center is open and visible, with manual refresh; status/quote updates are internal only and do not automatically email customers or book calendar events. Deploy Previews display explicitly synthetic records in a deploy-scoped ledger, never real website inquiries. Test a production verified submission after publishing to confirm event delivery and email notification.

### Building catering quotes

Open Command Center → Catering, add or open an inquiry, and select Build itemized quote. Add the current live menu products or custom items (e.g. staffing, service fees, beverages) with quantities, prices, and taxability. Confirm the event details and service area; travel is free in Amarillo, Claude, and Canyon. Outside the service area, open driving directions to look up one-way road mileage, enter it, and confirm the editable $1.00/mile default. The quote automatically charges both directions. The route origin is optional; enter the actual departure location, not a guessed address.

Enter the applicable sales tax rate explicitly (including zero where appropriate), any discount (fixed dollars or percentage of the entire pre-tax subtotal, including travel), deposit, expiration date, and customer-facing terms. Save to calculate and persist a numbered revision server-side; download the saved PDF to review and send manually. Internal inquiry notes are not included, and saving does not send an email, confirm a booking, or collect payment. The latest saved revision replaces the previous version; keep a copy of any PDF sent to a client. A new revision does not automatically change inquiry status. Use the existing status workflow to mark it quoted after sending. Preview PDFs contain an explicit demo label and use only synthetic customer records.

Run `node --experimental-strip-types --test tests/catering*.test.mjs` to verify arithmetic, workflow and PDF generation. Roll back via Netlify to the preceding deployment if necessary; the additional optional quote field is backward-compatible with existing inquiries.
