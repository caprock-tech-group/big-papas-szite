import { siteConfig } from "./site-config";
import { menu, visible, productPrice, upcomingEvents, eventView } from "./public-data";
const menuItems = visible(menu.products);
const menuAddOns = visible(menu.addOns);
const drinks = visible(menu.drinks);
const desserts = visible(menu.desserts);

const externalLinkProps = {
  target: "_blank",
  rel: "noreferrer noopener",
} as const;

function ArrowIcon() {
  return (
    <svg className="icon icon--arrow" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg className="icon icon--facebook" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 8h3V4.2c-.5-.1-2.1-.2-3.3-.2C11 4 9 5.7 9 8.8V12H6v4h3v8h4v-8h3.3l.7-4H13V9.2c0-.8.3-1.2 1-1.2Z" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg className="icon icon--map-pin" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg className="icon icon--truck" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg className="icon icon--bag" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 8h12l1 13H5L6 8Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg className="icon icon--star" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 2.5 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.1l6.2-.9L12 2.5Z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg className="icon icon--calendar" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z" />
      <path d="M3 9h18M8 2v4M16 2v4" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg className="icon icon--clock" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

const initialEvents = upcomingEvents().map((event, index) => ({
  ...event, ...eventView(event),
  image: ["/assets/v1/big-hoss-hero-768.webp", "/assets/v1/loaded-potato-lineup-768.webp", "/assets/v1/big-papas-logo-168.webp"][index % 3],
  imageAlt: ["Big Papa's brisket-loaded baked potato", "A lineup of loaded baked potatoes", "Big Papa's logo"][index % 3],
  imagePosition: "center", branded: index % 3 === 2,
}));
function BrandLockup({ footer = false }: { footer?: boolean }) {
  return (
    <span className={footer ? "brand brand--footer" : "brand"} aria-label={siteConfig.name}>
      <span className="brand-logo-shell" aria-hidden="true">
        <img
          className="brand-logo"
          src="/assets/v1/big-papas-logo-168.webp"
          alt=""
          width="168"
          height="168"
          loading={footer ? "lazy" : "eager"}
        />
      </span>
      <span className="brand-words">
        <strong>Big Papa&apos;s</strong>
        <small>Texas Loaded Potatoes</small>
      </span>
    </span>
  );
}

export default function Home() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FoodEstablishment",
    name: siteConfig.name,
    url: siteConfig.siteUrl,
    image: `${siteConfig.siteUrl}/images/big-hoss-hero.webp`,
    logo: `${siteConfig.siteUrl}/images/big-papas-logo.webp`,
    description: siteConfig.description,
    telephone: siteConfig.phone,
    servesCuisine: ["Texas comfort food", "Loaded baked potatoes", "Barbecue"],
    priceRange: "$9.99–$18.99",
    "@id": siteConfig.siteUrl + "/#business",
    hasMap: siteConfig.mapsUrl,
    hasMenu: `${siteConfig.siteUrl}/menu/`,
    potentialAction: {
      "@type": "OrderAction",
      target: siteConfig.onlineOrderUrl,
    },
    sameAs: [siteConfig.facebookUrl, siteConfig.mapsUrl],
    areaServed: [
      { "@type": "City", name: "Claude, Texas" },
      { "@type": "City", name: "Amarillo, Texas" },
      { "@type": "AdministrativeArea", name: "Texas Panhandle" },
    ],
  };

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>

      <div className="announcement announcement--christmas" role="note">
        <span><StarIcon /></span>
        <p>GIFT CARDS FOR EVERY OCCASION: <a href={siteConfig.giftCardUrl} {...externalLinkProps}>BIG PAPA&apos;S E-GIFT CARDS — SHOP NOW <ArrowIcon /></a></p>
        <span><StarIcon /></span>
      </div>

      <aside className="live-now-banner" data-live-now-banner role="status" hidden>
        <div className="live-now-banner__inner">
          <div className="live-now-banner__copy">
            <p className="live-now-banner__kicker">
              <span className="live-now-banner__pulse" aria-hidden="true" /> Live now
            </p>
            <strong>Big Papa&apos;s is open!</strong>
            <p className="live-now-banner__details">
              <span data-live-banner-place>We&apos;re parked and serving</span>
              <small data-live-banner-hours hidden />
            </p>
          </div>
          <div className="live-now-banner__actions">
            <a data-live-banner-directions href="#" {...externalLinkProps}>
              <MapPinIcon /> Get directions
            </a>
            <a href={siteConfig.onlineOrderUrl} {...externalLinkProps}>
              <BagIcon /> Order online
            </a>
          </div>
        </div>
      </aside>

      <header className="site-header">
        <a className="brand-link" href="#top">
          <BrandLockup />
        </a>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <a href="/menu/">Menu</a>
          <a href="#reviews">Reviews</a>
          <a className="nav-gift-link" href="#gift-cards">Gift cards</a>
          <a href="/schedule/">Schedule</a>
          <a href="/catering/">Catering</a>
          <a href="#find-us">Find us</a>
          <a href="#our-story">Our story</a>
          <a href={siteConfig.facebookUrl} {...externalLinkProps}>Facebook</a>
          <a className="nav-cta nav-cta--order" href={siteConfig.onlineOrderUrl} {...externalLinkProps}>
            <BagIcon /> Order online
          </a>
        </nav>

        <details className="mobile-nav">
          <summary aria-label="Open navigation"><span /><span /><span /></summary>
          <nav aria-label="Mobile navigation">
            <a href="/menu/">Menu</a>
            <a href="#reviews">Reviews</a>
            <a href="#gift-cards">Gift cards</a>
            <a href="/schedule/">Schedule</a>
          <a href="/catering/">Catering</a>
            <a href="#find-us">Find us</a>
            <a href="#our-story">Our story</a>
            <a href={siteConfig.facebookUrl} {...externalLinkProps}>Facebook</a>
            <a className="mobile-order-link" href={siteConfig.onlineOrderUrl} {...externalLinkProps}>
              Order online
            </a>
          </nav>
        </details>
      </header>

      <main id="main-content">
        <section className="hero" id="top" aria-labelledby="hero-title">
          <img
            className="hero-image"
            src="/assets/v1/big-hoss-hero-1774.webp"
            srcSet="/assets/v1/big-hoss-hero-480.webp 480w, /assets/v1/big-hoss-hero-768.webp 768w, /assets/v1/big-hoss-hero-1200.webp 1200w, /assets/v1/big-hoss-hero-1774.webp 1774w"
            sizes="100vw"
            alt="A Texas-sized baked potato loaded with smoked brisket and melted cheese"
            width="1774"
            height="887"
            fetchPriority="high"
          />
          <div className="hero-overlay" />
          <div className="hero-grain" />
          <div className="hero-content">
            <p className="eyebrow eyebrow--light"><span /> Home of The Big Hoss</p>
            <h1 id="hero-title">
              Big portions.<br />
              <em>Bold flavor.</em><br />
              Texas style.
            </h1>
            <p className="hero-local-subheadline">Loaded Baked Potatoes in Amarillo &amp; the Texas Panhandle</p>
            <p className="hero-copy">
              Big Papa&apos;s serves Texas-sized loaded baked potatoes, loaded French fries, and
              smoked BBQ favorites from our family-owned food truck in Amarillo, Claude,
              and communities across the Texas Panhandle.
            </p>
            <div className="hero-actions">
              <a className="button button--primary" href={siteConfig.onlineOrderUrl} {...externalLinkProps}>
                <BagIcon /> Order online
              </a>
              <a className="button button--ghost" href="#menu">
                Explore the menu <ArrowIcon />
              </a>
            </div>
            <a className="hero-pickup-cta" href="/pickup/" data-pickup-promo hidden>
              <TruckIcon /> <span>Already placed an online order? Check in from your car</span> <ArrowIcon />
            </a>
            <a className="hero-gift-cta" href={siteConfig.giftCardUrl} {...externalLinkProps}>
              <span className="hero-gift-cta__badge">GIVE BIG PAPA'S</span>
              <span>Big flavor makes a great gift. <strong>Buy an e-gift card <ArrowIcon /></strong></span>
            </a>
            <ul className="hero-proof" aria-label="What makes Big Papa's special">
              <li><span><StarIcon /></span> Texas-sized portions</li>
              <li><span><TruckIcon /></span> Panhandle-owned</li>
            </ul>
          </div>
          <div className="hero-caption" aria-hidden="true">
            <span>01</span>
            <div><strong>The Big Hoss</strong><small>Brisket or pulled pork • Signature potato</small></div>
          </div>
        </section>

        <section className="menu-section" id="menu" aria-labelledby="menu-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span /> Meet the heavy hitters</p>
              <h2 id="menu-title">Today&apos;s loaded lineup.</h2>
            </div>
            <p data-public-base-copy>
              {menu.friesEnabled !== false ? "Choose every loaded favorite on a baked potato or French fries. Same toppings. Same price." : "Every loaded favorite starts with a hot, fluffy baked potato and ends loaded."}
            </p>
          </div>

          <div className="menu-trust-strip" data-google-trust aria-label="Google customer rating">
            <div className="menu-trust-stars" aria-hidden="true">★★★★★</div>
            <div className="menu-trust-copy">
              <strong data-google-rating>Real Google customer reviews</strong>
              <a data-google-read-link href="https://maps.google.com/maps?cid=6339204796454092546" target="_blank" rel="noopener noreferrer">Read what customers say <ArrowIcon /></a>
            </div>
          </div>

          <a className="live-qr-menu-link" href="/menu/">
            <span>SCAN-FRIENDLY, ALWAYS CURRENT</span>
            <strong>Open our live mobile menu <ArrowIcon /></strong>
          </a>

          <div className="menu-cooking-notice" data-public-cooking-notice role="status" aria-live="polite" hidden={!menu.board.tatersCooking}>
            <strong data-public-cooking-title>Temporarily sold out — more taters are cooking!</strong>
            <p data-public-cooking-message hidden={!menu.board.cookingMessage}>{menu.board.cookingMessage}</p>
            <span data-public-cooking-detail>Thanks for your patience. Ask us about the next batch.</span>
          </div>
          <div className="menu-grid" data-public-menu-products aria-live="polite">
            {menuItems.map((item) => (
              <article
                className={`menu-card menu-card--${item.accent}${item.isNew ? " menu-card--new" : ""}${item.available === false ? " menu-card--sold-out" : ""}`}
                key={item.name}
                data-public-menu-product
              >
                <div className="menu-card-topline">
                  <p>{item.eyebrow}</p>
                  {item.isNew && <span className="new-tag">New</span>}
                </div>
                <div className="menu-card-heading">
                  <h3>{item.name}</h3>
                  <strong className="menu-price">{productPrice(item.price)}</strong>
                </div>
                <span className="menu-rule" />
                <p className="menu-description">{item.description}</p>
                {item.available === false ? <span className="sold-out-tag">Sold out today</span> : menu.board.tatersCooking ? <span className="cooking-tag">Taters cooking</span> : item.name === "The Big Hoss" && (
                  <span className="signature-tag"><StarIcon /> Papa&apos;s pick</span>
                )}
              </article>
            ))}
          </div>

          <p className="availability-note" data-public-menu-status>
            Today&apos;s menu updates here automatically when availability changes.
          </p>

          <section className="deals-section" id="deals" aria-labelledby="deals-title">
            <h2 id="deals-title">Big Papa&apos;s deals</h2>
            <p><strong>Tater Happy Hour:</strong> $10 select taters from 3–5 PM when offered (excludes Big Hoss and Philly).</p>
            <p><strong>Family Pack:</strong> $49.99 for two Big Hosses, two OG Papas and four drinks, 5–8 PM when offered.</p>
            <p>Deals are truck or phone orders only at <a href="tel:+18066787154">806-678-7154</a> — not available through online ordering. Check our <a href="/schedule/">schedule</a> and Facebook for deal dates and availability.</p>
          </section>
          <section className="menu-testimonials" id="reviews" aria-labelledby="menu-reviews-title" data-google-reviews>
            <div className="menu-testimonials-heading">
              <p className="eyebrow"><span /> Real Google customer reviews</p>
              <h2 id="menu-reviews-title">THE WORD IS GETTING OUT.</h2>
              <a data-google-read-link href="https://maps.google.com/maps?cid=6339204796454092546" target="_blank" rel="noopener noreferrer">See all reviews on Google Maps <ArrowIcon /></a>
            </div>
            <div className="google-reviews-cards" data-google-review-cards hidden />
            <p className="menu-testimonials-fallback" data-google-reviews-status>
              See why people are talking about Big Papa&apos;s.
              <a data-google-read-link href="https://maps.google.com/maps?cid=6339204796454092546" target="_blank" rel="noopener noreferrer"> Read our customer reviews on Google Maps.</a>
            </p>
            <p className="google-reviews-attribution">
              Reviews from <a data-google-read-link href="https://maps.google.com/maps?cid=6339204796454092546" target="_blank" rel="noopener noreferrer">Google Maps</a>.
              <a href="https://support.google.com/contributionpolicy/answer/7400114" target="_blank" rel="noopener noreferrer">Review policies</a>
            </p>
          </section>

          <aside className="order-callout" aria-labelledby="order-callout-title">
            <div>
              <p>Skip the wait</p>
              <h3 id="order-callout-title">Order Online.</h3>
              <span>Build your order online, then pick it up hot from the Big Papa&apos;s trailer.</span>
            </div>
            <a className="button button--cream" href={siteConfig.onlineOrderUrl} {...externalLinkProps}>
              Start your order <ArrowIcon />
            </a>
          </aside>

          <div className="pickup-after-order" data-pickup-promo hidden>
            <span>Already ordered and parked?</span>
            <a href="/pickup/">Check in from your car <ArrowIcon /></a>
            <small>Enter the name on your order and a short vehicle description. Available when our trailer crew turns on car pickup.</small>
          </div>

          <div className="menu-extras" aria-label="Add-ons and drinks">
            <section className="menu-panel" aria-labelledby="addons-title">
              <p className="eyebrow"><span /> Make it yours</p>
              <h3 id="addons-title">Add-ons</h3>
              <ul className="price-list price-list--addons" data-public-menu-add-ons>
                {menuAddOns.map((item) => (
                  <li key={item.name}><span>{item.name}</span><strong>{item.available === false ? "Sold out" : item.price}</strong></li>
                ))}
              </ul>
            </section>

            <div className="menu-panel-stack">
            <section className="menu-panel menu-panel--drinks" hidden={!menu.drinksEnabled} aria-labelledby="drinks-title">
              <p className="eyebrow"><span /> Ice cold</p>
              <h3 id="drinks-title">Drinks</h3>
              <ul className="price-list" data-public-menu-drinks>
                {drinks.map((item) => (
                  <li key={item.name}><span>{item.name}</span><strong>{item.available === false ? "Sold out" : item.price}</strong></li>
                ))}
              </ul>
              <div className="combo-callout" data-public-menu-combo hidden={!menu.drinksEnabled || !menu.combo.enabled}>
                <div><small data-public-menu-combo-label>{menu.combo.label}</small><strong data-public-menu-combo-description>{menu.combo.description}</strong></div>
                <span data-public-menu-combo-price>{menu.combo.price}</span>
              </div>
              <div className="combo-callout combo-callout--cobbler" data-public-menu-cobbler-combo hidden={!menu.drinksEnabled || !menu.cobblerCombo.enabled || !desserts.some(item => item.available !== false)}>
                <div><small data-public-menu-cobbler-combo-label>{menu.cobblerCombo.label}</small><strong data-public-menu-cobbler-combo-description>{menu.cobblerCombo.description}</strong></div>
                <span data-public-menu-cobbler-combo-price>{menu.cobblerCombo.price}</span>
              </div>
            </section>
            <section className="menu-panel menu-panel--desserts" data-public-menu-desserts-section hidden={desserts.length === 0} aria-labelledby="desserts-title">
              <p className="eyebrow"><span /> Something sweet</p>
              <h3 id="desserts-title">Desserts</h3>
              <ul className="price-list" data-public-menu-desserts>
                {desserts.map(item => <li key={item.name}><span>{item.name}</span><strong>{item.available === false ? "Sold out" : item.price}</strong></li>)}
              </ul>
            </section>
            </div>
          </div>

          <figure className="lineup-photo">
            <img
              src="/assets/v1/loaded-potato-lineup-1774.webp"
              srcSet="/assets/v1/loaded-potato-lineup-480.webp 480w, /assets/v1/loaded-potato-lineup-768.webp 768w, /assets/v1/loaded-potato-lineup-1200.webp 1200w, /assets/v1/loaded-potato-lineup-1774.webp 1774w"
              sizes="(max-width: 760px) 100vw, 80vw"
              alt="A lineup of Texas-sized loaded baked potatoes"
              width="1774"
              height="887"
              loading="lazy"
            />
            <figcaption>
              <p>Make it a meal</p>
              <strong>Texas-sized loaded favorites</strong>
              <span>See the live menu for available sides and drinks.</span>
            </figcaption>
          </figure>
        </section>

        <section className="gift-cards-section" id="gift-cards" aria-labelledby="gift-cards-title">
          <div className="gift-cards-inner">
            <div className="gift-cards-copy">
              <p className="gift-cards-kicker"><StarIcon /> BIG PAPA&apos;S GIFT CARDS <StarIcon /></p>
              <h2 id="gift-cards-title">GIVE &apos;EM<br /><em>THE GOOD STUFF.</em></h2>
              <p className="gift-cards-lead">Birthdays, holidays, thank-yous, or just because — give somebody a Big Papa&apos;s gift card and let them pick their favorite loaded tater. Big portions. Bold flavor. Texas style.</p>
              <div className="gift-cards-actions">
                <a className="button gift-cards-button" href={siteConfig.giftCardUrl} {...externalLinkProps}>
                  Buy an e-gift card <ArrowIcon />
                </a>
                <a className="gift-cards-secondary" href="#schedule">Or pick one up at our trailer <ArrowIcon /></a>
              </div>
              <p className="gift-cards-note">Shop e-gift cards online, or purchase a gift card in person when you visit the Big Papa&apos;s trailer. <a href="#schedule">See upcoming stops.</a></p>
            </div>
            <a className="gift-card-photo" href={siteConfig.giftCardUrl} {...externalLinkProps} aria-label="Shop Big Papa's gift cards">
              <img src="/images/big-papas-gift-card.svg" width="800" height="600" alt="Big Papa's Texas Loaded Potatoes gift card featuring our official artwork and the words Gift Card" loading="lazy" />
            </a>
          </div>
        </section>

        <section className="schedule-section" id="schedule" aria-labelledby="schedule-title" data-calendar-events>
          <div className="schedule-shell">
            <div className="section-heading schedule-heading">
              <div>
                <p className="eyebrow"><span /> Follow the flavor</p>
                <h2 id="schedule-title">Upcoming stops.</h2>
              </div>
              <div className="schedule-intro">
                <p>See where our mobile food trailer is headed next. <a href="/schedule/">View this week&apos;s schedule</a>, including recurring stops at House of Furniture (716 I-40 West, Amarillo, TX).</p>
                <p className="schedule-sync-note">
                  <span className="schedule-sync-dot" aria-hidden="true" />
                  <strong data-calendar-status>Google Calendar schedule</strong>
                  <span>Updates automatically.</span>
                </p>
              </div>
            </div>

            <div className="event-card-grid" data-calendar-grid aria-live="polite">
              {initialEvents.map((event) => (
                <article className="schedule-card" data-calendar-card data-calendar-end={event.end} data-calendar-all-day={event.allDay ? "true" : "false"} key={`${event.month}-${event.day}-${event.title}`}>
                  <div className={`schedule-card__cover${event.branded ? " schedule-card__cover--brand" : ""}`}>
                    <img
                      src={event.image}
                      alt={event.imageAlt}
                      width={event.branded ? 168 : 768}
                      height={event.branded ? 168 : 384}
                      loading="lazy"
                      style={{ objectPosition: event.imagePosition }}
                    />
                    <span className="schedule-card__wash" aria-hidden="true" />
                    <time className="schedule-card__date" dateTime={event.start}>
                      <span>{event.month}</span>
                      <strong>{event.day}</strong>
                    </time>
                    <span className="schedule-card__source">Calendar event</span>
                  </div>

                  <div className="schedule-card__body">
                    <h3>{event.title}</h3>
                    <div className="schedule-card__meta">
                      <p><CalendarIcon /><span><strong>{event.date}</strong><small><ClockIcon /> {event.time}</small></span></p>
                      {event.location && <p><MapPinIcon /><span>{event.location}</span></p>}
                    </div>
                    {event.detailsUrl?.startsWith("https://") && <a className="schedule-card__link" href={event.detailsUrl} {...externalLinkProps}>
                      {event.detailsLabel || "Get directions"} <ArrowIcon />
                    </a>}
                  </div>
                </article>
              ))}
            </div>

            <div className="schedule-empty" data-calendar-empty hidden={initialEvents.length > 0}>
              <CalendarIcon />
              <div><strong>No upcoming stops are listed yet.</strong><span>Follow us on Facebook so you don&apos;t miss the next one.</span></div>
            </div>

            <div className="schedule-footnote">
              <p><CalendarIcon /><span><strong>Always know where we&apos;re headed.</strong> Additions, time changes, and cancellations flow here automatically from Big Papa&apos;s calendar.</span></p>
              <a href={siteConfig.facebookUrl} {...externalLinkProps}>Follow on Facebook <FacebookIcon /></a>
            </div>
          </div>
        </section>

        <section className="find-section" id="find-us" aria-labelledby="find-title" data-live-location>
          <div className="find-map" data-live-map>
            <div className="find-map-placeholder" data-live-placeholder aria-hidden="true">
              <div className="route route--one" />
              <div className="route route--two" />
              <span className="map-label map-label--claude">Claude</span>
              <span className="map-label map-label--amarillo">Amarillo</span>
              <span className="map-pin map-pin--claude"><MapPinIcon /></span>
              <span className="map-pin map-pin--amarillo"><MapPinIcon /></span>
              <div className="truck-badge"><TruckIcon /><span>Big Papa<br />Tracker</span></div>
            </div>
            <iframe
              className="live-map-frame"
              data-live-map-frame
              title="Big Papa's current location map"
              loading="lazy"
              referrerPolicy="no-referrer"
              hidden
            />
            <div className="live-map-badge" data-live-map-badge hidden>
              <span aria-hidden="true" /> Live now
            </div>
          </div>

          <div className="find-content">
            <p className="eyebrow eyebrow--light"><span /> Live truck locator</p>
            <h2 id="find-title" data-live-title>Catch us when we roll into town.</h2>
            <p data-live-summary>
              When we&apos;re parked and serving, our live pin appears here. Check Facebook for
              upcoming stops, service times, and sellout updates.
            </p>
            <div className="location-card" data-live-card aria-live="polite">
              <MapPinIcon />
              <div>
                <small data-live-kicker>Current status</small>
                <strong data-live-place>Waiting for today&apos;s stop</strong>
                <span className="location-updated" data-live-updated>Serving {siteConfig.serviceArea}</span>
              </div>
              <span className="location-status-dot" data-live-status-dot aria-hidden="true" />
            </div>
            <div className="live-details" data-live-details hidden>
              <p data-live-hours hidden />
              <p data-live-note hidden />
            </div>
            <div className="live-location-actions">
              <a className="button button--primary" data-live-directions href="#" {...externalLinkProps} hidden>
                <MapPinIcon /> Get directions
              </a>
              <a className="button button--ghost" href={siteConfig.facebookUrl} {...externalLinkProps}>
                <FacebookIcon /> Schedule updates
              </a>
            </div>
          </div>
        </section>

        <section className="story-section" id="our-story" aria-labelledby="story-title">
          <div className="story-copy">
            <p className="eyebrow"><span /> Panhandle roots</p>
            <h2 id="story-title">Built in Claude.<br />Made for Texas.</h2>
            <p className="story-lead">
              Big Papa&apos;s is a family-owned mobile kitchen with one straightforward mission:
              serve bold, satisfying food that earns its name.
            </p>
            <p>
              We started with the humble baked potato, gave it a Texas-sized upgrade, and built a
              menu around the kind of comfort food people actually get excited about. Wherever the
              trailer lands, come hungry.
            </p>
            <div className="story-signoff">
              <span><StarIcon /></span>
              <div><strong>Proudly Panhandle-owned</strong><small>{siteConfig.homeBase}</small></div>
            </div>
          </div>

          <aside className="brand-crest" aria-label="Big Papa's official logo">
            <img
              src="/images/big-papas-logo.webp"
              alt="Big Papa's Texas Loaded Potatoes official logo"
              width="900"
              height="900"
              loading="lazy"
            />
            <p>{siteConfig.tagline}</p>
          </aside>
        </section>

        <section className="event-section" aria-labelledby="event-title">
          <div>
            <p className="eyebrow eyebrow--light"><span /> Bring the big flavor</p>
            <h2 id="event-title">Want Big Papa&apos;s at your event?</h2>
            <p>Community events, workplace lunches, private gatherings—we&apos;d love to hear what you&apos;re planning.</p>
          </div>
          <a className="button button--cream" href="/catering/">
            Request a catering quote <ArrowIcon />
          </a>
        </section>

        <section className="faq-section" id="faq" aria-labelledby="faq-title">
          <div className="faq-intro">
            <p className="eyebrow"><span /> Good to know</p>
            <h2 id="faq-title">Big Papa&apos;s FAQs</h2>
            <p>Questions about our loaded potatoes, ordering, or getting us to your next event?</p>
          </div>
          <div className="faq-questions">
            <details>
              <summary>Where is Big Papa&apos;s food truck today?</summary>
              <p>We travel between Amarillo, Claude, and other Texas Panhandle communities. Check our <a href="#schedule">upcoming schedule</a> and <a href="#find-us">live location</a> for the latest stop and serving times.</p>
            </details>
            <details>
              <summary>Can I buy Big Papa&apos;s gift cards online or at the trailer?</summary>
              <p>Yes! <a href={siteConfig.giftCardUrl} {...externalLinkProps}>Buy an e-gift card online</a> and send it digitally, or purchase a gift card in person at the trailer. Find us on our <a href="#schedule">upcoming schedule</a>.</p>
            </details>
            <details>
              <summary>Can I order loaded fries instead of a baked potato?</summary>
              <p>Yes! When loaded fries are available at the current stop, you can choose baked potatoes or loaded fries with the same toppings and price. Check our live menu for current availability.</p>
            </details>
            <details>
              <summary>Can I order online for pickup?</summary>
              <p>Yes. Use our <a href={siteConfig.onlineOrderUrl} {...externalLinkProps}>online ordering page</a> to view available items and place a pickup order when ordering is active.</p>
            </details>
            <details>
              <summary>Does Big Papa&apos;s cater private events and company lunches?</summary>
              <p>We welcome inquiries for workplace lunches, celebrations, and community events around the Texas Panhandle. <a href={siteConfig.messengerUrl} {...externalLinkProps}>Message us</a> with your date, location, estimated attendance, and serving preferences.</p>
            </details>
            <details>
              <summary>What hours are you open?</summary>
              <p>Our hours change based on each location and event. See our <a href="#schedule">Google Calendar-powered schedule</a> and live truck location for current serving details.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <BrandLockup footer />
          <p>{siteConfig.tagline}<span className="footer-contact">Call Big Papa&apos;s: <a href={`tel:${siteConfig.phone}`}>(806) 678-7154</a></span></p>
          <nav aria-label="Footer navigation">
            <a href="/menu/">Menu</a>
            <a href="/menu/">Live QR menu</a>
            <a href="#gift-cards">Gift cards</a>
            <a href="/schedule/">Schedule</a>
          <a href="/catering/">Catering</a>
            <a href="#find-us">Find us</a>
            <a href="#our-story">Our story</a>
            <a href="#faq">FAQ</a>
            <a href={siteConfig.facebookUrl} {...externalLinkProps}>Facebook</a>
            <a href={siteConfig.onlineOrderUrl} {...externalLinkProps}>Order online</a>
          </nav>
        </div>
        <div className="footer-bottom">
          <p>© 2026 Big Papa&apos;s Texas Loaded Potatoes. All rights reserved.</p>
          <p>Family-owned in Claude, Texas.</p>
        </div>
      </footer>

      <nav className="mobile-action-bar" aria-label="Quick actions">
        <a data-mobile-live-action href="#menu">
          <span className="mobile-live-dot" data-mobile-live-dot aria-hidden="true" hidden />
          <span data-mobile-live-label>View menu</span>
        </a>
        <a href={siteConfig.onlineOrderUrl} {...externalLinkProps}>Order online <ArrowIcon /></a>
      </nav>

      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify({"@context":"https://schema.org","@type":"WebSite","@id":siteConfig.siteUrl + "/#website",name:siteConfig.name,url:siteConfig.siteUrl,publisher:{"@id":siteConfig.siteUrl + "/#business"}})}} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
    </>
  );
}
