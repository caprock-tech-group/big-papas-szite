(() => {
  "use strict";
  const $ = (q) => document.querySelector(q);
  const queue = $("[data-pickup-list]");
  if (!queue) return;
  let authorized = false;
  let enabled = false;
  let lastKnown = new Set();
  let baselineReady = false;
  let playingSound = true;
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
  const soundButton = $("[data-pickup-sound]");
  const testButton = $("[data-pickup-test-sound]");
  const soundHint = $("[data-pickup-sound-hint]");

  function updateSoundControls() {
    soundButton.textContent = playingSound ? "🔔 Sound ON" : "🔕 Sound OFF";
    soundButton.setAttribute("aria-pressed", String(playingSound));
    if (testButton) testButton.disabled = !playingSound;
    if (soundHint) soundHint.textContent = !playingSound
      ? "Sound is muted. Tap Sound ON to restore arrival alerts."
      : audio?.state === "running"
        ? "Loud arrival alert is ready. Tap Test sound to hear it."
        : "Sound defaults ON. Tap Test sound once to activate audio in this browser.";
  }

  // Browsers block audio until a genuine user interaction. Never try to work
  // around that restriction; unlock the context on a staff tap/key press.
  async function unlockAudio() {
    if (!playingSound) return false;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error("Web Audio unsupported");
      audio ||= new Audio();
      if (audio.state !== "running") await audio.resume();
      updateSoundControls();
      return audio.state === "running";
    } catch {
      if (soundHint) soundHint.textContent = "Your browser is blocking sound. Tap Test sound, or check its audio settings.";
      return false;
    }
  }

  function beep() {
    if (!playingSound || !audio || audio.state !== "running") {
      updateSoundControls();
      return;
    }
    try {
      const now = audio.currentTime + 0.02;
      // Three clearly audible dual-tone pulses, closer to an arrival bell
      // than the old 0.15-gain, 180ms sine beeps. Compressor controls peaks.
      const compressor = audio.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 6;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.18;
      compressor.connect(audio.destination);
      for (let pulse = 0; pulse < 3; pulse++) {
        const startAt = now + pulse * 0.38;
        for (const [pitch, level] of [[740, 0.37], [1040, 0.24]]) {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(pitch, startAt);
          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.linearRampToValueAtTime(level, startAt + 0.015);
          gain.gain.setValueAtTime(level, startAt + 0.21);
          gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.31);
          osc.connect(gain).connect(compressor);
          osc.start(startAt);
          osc.stop(startAt + 0.32);
          osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
            if (pulse === 2 && pitch === 1040) compressor.disconnect();
          };
        }
      }
    } catch {
      if (soundHint) soundHint.textContent = "Audio could not play. Check this device's browser sound settings.";
    }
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
      if (a.status === "coming_out") {
        card.classList.add("is-coming-out");
        const stage = document.createElement("strong");
        stage.className = "pickup-stage-label";
        stage.textContent = "✓ Crew on the way";
        details.append(stage);
      }
      const actions = document.createElement("div");
      actions.className = "pickup-arrival-actions";
      if (a.status === "waiting") {
        const coming = document.createElement("button");
        coming.type = "button";
        coming.className = "pickup-coming-out";
        coming.textContent = "→ Coming Out";
        coming.setAttribute("aria-label", "Notify " + a.name + " that the crew is coming out");
        coming.addEventListener("click", () => void action({ action: "coming_out", id: a.id }, coming));
        actions.append(coming);
      }
      const delivered = document.createElement("button");
      delivered.type = "button";
      delivered.className = "pickup-delivered";
      delivered.textContent = "✓ Delivered";
      delivered.addEventListener("click", () => void deliver(a.id, delivered));
      actions.append(delivered);
      card.append(details, actions);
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
  soundButton.addEventListener("click", async () => {
    playingSound = !playingSound;
    if (playingSound && await unlockAudio()) beep();
    updateSoundControls();
  });
  testButton?.addEventListener("click", async () => {
    if (await unlockAudio()) beep();
  });
  const unlockFromInteraction = (event) => {
    if (!playingSound || event.target === soundButton || event.target === testButton) return;
    void unlockAudio();
  };
  document.addEventListener("pointerdown", unlockFromInteraction, { capture: true });
  document.addEventListener("keydown", unlockFromInteraction, { capture: true });

  window.addEventListener("bigpapas:command-ready", () => {
    authorized = true;
    baselineReady = false;
    updateSoundControls();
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
  updateSoundControls();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && authorized && enabled) void refresh();
  });
})();