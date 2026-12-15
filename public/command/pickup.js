(() => {
  "use strict";
  const $ = (q) => document.querySelector(q);
  const queue = $("[data-pickup-list]");
  if (!queue) return;
  let authorized = false;
  let enabled = false;
  let lastKnown = new Set();
  let baselineReady = false;
  let playingSound = false;
  let inFlight = false;
  let timer = null;
  let audio = null;
  let lastAlert = 0;

  function status(message, error = false) {
    const node = $("[data-pickup-message]");
    node.textContent = message;
    node.classList.toggle("is-error", error);
  }
  function formatTime(value) {
    try { return new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }).format(new Date(value)); }
    catch { return "just now"; }
  }
  async function request(method = "GET", body = null) {
    const response = await fetch("/api/command/pickup", {
      method, cache: "no-store", credentials: "same-origin",
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let data = {};
    try { data = await response.json(); } catch { /* Errors are handled by status. */ }
    if (!response.ok) throw new Error(data.message || "Could not update pickup.");
    return data;
  }
  function beep() {
    if (!playingSound || !audio) return;
    try {
      if (audio.state === "suspended") void audio.resume();
      const now = audio.currentTime;
      for (const [delay, pitch] of [[0, 740], [0.24, 880]]) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = "sine"; osc.frequency.value = pitch;
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.15, now + delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.18);
        osc.connect(gain).connect(audio.destination);
        osc.start(now + delay); osc.stop(now + delay + 0.2);
      }
    } catch { /* Visual alert remains available. */ }
  }
  function render(data) {
    enabled = data.enabled === true;
    const arrivals = Array.isArray(data.arrivals) ? data.arrivals : [];
    const toggle = $("[data-pickup-enabled]");
    toggle.checked = enabled;
    $("[data-pickup-toggle-label]").textContent = enabled ? "ON" : "OFF";
    $("[data-pickup-toggle-title]").textContent = enabled ? "Car pickup is ON" : "Car pickup is OFF";
    $("[data-pickup-count]").textContent = String(arrivals.length);
    $("[data-pickup-today-status]").textContent = enabled ? `${arrivals.length} car${arrivals.length === 1 ? "" : "s"} waiting` : "Currently off";
    for (const id of ["[data-pickup-badge]", "[data-pickup-mobile-badge]"]) {
      const badge = $(id);
      if (!badge) continue;
      badge.hidden = arrivals.length === 0;
      badge.textContent = String(arrivals.length);
    }
    const present = new Set(arrivals.map(a => a.id));
    const fresh = arrivals.filter(a => !lastKnown.has(a.id));
    if (baselineReady && fresh.length) {
      status(`🚗 ${fresh.length} new car${fresh.length === 1 ? "" : "s"} checked in! Look for the highlighted arrival`);
      if (Date.now() - lastAlert > 4000) { beep(); lastAlert = Date.now(); }
      document.title = `(${arrivals.length} 🚗) Big Papa's Command Center`;
    } else {
      status(enabled ? (arrivals.length ? `${arrivals.length} car${arrivals.length === 1 ? "" : "s"} waiting. Updates about every 30 seconds while this tab is visible.` : "Ready for arrivals. Customers can check in now.") : "Car pickup is off. Turn it on when you're ready to bring orders out.");
      document.title = "Big Papa's Command Center";
    }
    lastKnown = present;
    baselineReady = true;
    queue.replaceChildren();
    if (!arrivals.length) {
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = "No cars waiting right now.";
      queue.append(p);
      return;
    }
    for (const a of arrivals) {
      const card = document.createElement("article");
      card.className = "pickup-arrival" + (fresh.some(f => f.id === a.id) && baselineReady ? " is-new" : "");
      const details = document.createElement("div");
      const title = document.createElement("h4");
      title.textContent = a.name;
      const desc = document.createElement("p");
      desc.textContent = "🚗 " + a.vehicle;
      const stamp = document.createElement("small");
      stamp.textContent = "Arrived " + formatTime(a.arrivedAt);
      details.append(title, desc, stamp);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "✓ Delivered";
      button.addEventListener("click", () => void deliver(a.id, button));
      card.append(details, button);
      queue.append(card);
    }
  }
  async function refresh() {
    if (!authorized || inFlight || document.hidden) return;
    inFlight = true;
    try {
      const data = await request();
      render(data);
    } catch (error) {
      if (/Sign in/i.test(error.message)) authorized = false;
      status(error.message || "Pickup updates unavailable. Tap Check now to retry.", true);
    } finally { inFlight = false; }
  }
  function schedule() {
    if (timer) clearInterval(timer);
    // No timers, function calls or storage reads while the feature is off.
    if (authorized && enabled) timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30_000);
  }
  async function action(body, button) {
    if (!authorized) return;
    button.disabled = true;
    try {
      const data = await request("POST", body);
      render(data);
      schedule();
    } catch (error) {
      status(error.message || "Pickup update failed.", true);
    } finally { button.disabled = false; }
  }
  async function deliver(id, button) {
    await action({ action: "delivered", id }, button);
  }
  const toggle = $("[data-pickup-enabled]");
  toggle.addEventListener("change", () => void action({ action: "toggle", enabled: toggle.checked }, toggle));
  $("[data-pickup-refresh]").addEventListener("click", () => void refresh());
  $("[data-pickup-sound]").addEventListener("click", async (event) => {
    playingSound = !playingSound;
    if (playingSound) {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error("Sound is not supported in this browser.");
        audio ||= new Audio();
        await audio.resume();
        beep();
      } catch { playingSound = false; }
    }
    event.currentTarget.textContent = playingSound ? "🔔 Sound on" : "🔕 Sound off";
    event.currentTarget.setAttribute("aria-pressed", String(playingSound));
  });
  window.addEventListener("bigpapas:command-ready", () => {
    authorized = true;
    baselineReady = false;
    void refresh().then(schedule);
  });
  window.addEventListener("bigpapas:command-logout", () => {
    authorized = false;
    enabled = false;
    baselineReady = false;
    if (timer) clearInterval(timer);
  });
  window.addEventListener("bigpapas:command-view", (event) => {
    if (event.detail?.view === "pickup" && authorized && enabled && !document.hidden) void refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && authorized && enabled) void refresh();
  });
})();