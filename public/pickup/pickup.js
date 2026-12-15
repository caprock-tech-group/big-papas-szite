(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const loading = $("[data-loading]");
  const closed = $("[data-closed]");
  const checkin = $("[data-checkin]");
  const success = $("[data-success]");
  const form = $("[data-form]");
  const feedback = $("[data-feedback]");
  const submit = $("[data-submit]");
  const directions = $("[data-directions]");
  let truck = null;

  const STATUS_STORAGE_KEY = "bigpapas-pickup-status-v1";
  const STATUS_INTERVAL_MS = 30_000;
  const MAX_STATUS_AGE_MS = 3 * 60 * 60_000;
  let statusToken = null;
  let checkedInAt = null;
  let statusTimer = null;
  let statusBusy = false;
  let checkCount = 0;

  function saveCustomerToken(token, at) {
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;
    statusToken = token;
    checkedInAt = Number.isFinite(Date.parse(at)) ? Date.parse(at) : Date.now();
    try { sessionStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify({ token, at: checkedInAt })); } catch {}
  }
  function restoreCustomerToken() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STATUS_STORAGE_KEY) || "null");
      if (saved && typeof saved.token === "string" && /^[A-Za-z0-9_-]{43}$/.test(saved.token)
        && typeof saved.at === "number" && Date.now() - saved.at < MAX_STATUS_AGE_MS
        && saved.at < Date.now() + 10_000) {
        statusToken = saved.token;
        checkedInAt = saved.at;
        return true;
      }
    } catch {}
    return false;
  }
  function clearCustomerToken() {
    statusToken = null;
    checkedInAt = null;
    try { sessionStorage.removeItem(STATUS_STORAGE_KEY); } catch {}
  }
  function stopStatusPolling() {
    if (statusTimer !== null) clearInterval(statusTimer);
    statusTimer = null;
  }
  function showCustomerStatus(stage) {
    loading.hidden = true;
    closed.hidden = true;
    checkin.hidden = true;
    success.hidden = false;
    const comingOut = stage === "coming_out";
    const delivered = stage === "delivered";
    success.classList.toggle("is-coming-out", comingOut);
    success.classList.toggle("is-delivered", delivered);
    $("[data-status-stage]").textContent = delivered ? "DELIVERED" : comingOut ? "ON THE WAY" : "CHECKED IN";
    $("[data-status-icon]").textContent = delivered ? "✓" : comingOut ? "→" : "✓";
    $("[data-status-title]").textContent = delivered ? "ENJOY YOUR TATERS!" : comingOut ? "WE'RE ON OUR WAY!" : "YOU'RE CHECKED IN!";
    $("[data-status-message]").textContent = delivered
      ? "Your order has been marked delivered. Thanks for choosing Big Papa's!"
      : comingOut
        ? "Our crew is bringing your order out now. Keep an eye out for us!"
        : "We've let the trailer crew know you've arrived. Please stay parked and keep an eye out for us.";
    $("[data-status-note]").textContent = delivered
      ? "All set — enjoy!"
      : comingOut
        ? "Your crew has acknowledged your arrival. We're coming to your vehicle."
        : statusToken
          ? "Keep this page open. We'll update it when our crew heads your way."
          : "You're checked in. Please keep an eye out for our crew.";
    $("[data-status-refresh]").hidden = delivered || !statusToken;
    if (delivered) { stopStatusPolling(); clearCustomerToken(); }
  }
  async function refreshCustomerStatus() {
    if (!statusToken || statusBusy || document.hidden) return;
    if (checkedInAt && Date.now() - checkedInAt > MAX_STATUS_AGE_MS) {
      stopStatusPolling();
      clearCustomerToken();
      $("[data-status-note]").textContent = "This check-in has expired. Please visit the trailer window if you still need help.";
      return;
    }
    statusBusy = true;
    try {
      const response = await fetch("/api/pickup/status", {
        method: "POST", cache: "no-store", credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ statusToken }),
      });
      const data = await response.json();
      if (response.status === 404) {
        stopStatusPolling();
        clearCustomerToken();
        $("[data-status-note]").textContent = "We can't find this check-in anymore. Please ask our crew at the window.";
        $("[data-status-refresh]").hidden = true;
        return;
      }
      if (!response.ok) throw new Error(data.message || "Status temporarily unavailable.");
      checkCount++;
      showCustomerStatus(data.status);
    } catch {
      $("[data-status-note]").textContent = "Status connection interrupted. You are still checked in; try Check status now.";
    } finally { statusBusy = false; }
  }
  function startCustomerStatus() {
    showCustomerStatus("waiting");
    stopStatusPolling();
    if (!statusToken) return;
    statusTimer = setInterval(() => {
      if (!document.hidden) void refreshCustomerStatus();
    }, STATUS_INTERVAL_MS);
  }
  $("[data-status-refresh]").addEventListener("click", () => void refreshCustomerStatus());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && statusToken && !success.hidden) void refreshCustomerStatus();
  });


  function mapsUrl(location) {
    // Link to the current GPS pin, not a static business address.
    return "https://www.google.com/maps/dir/?api=1&destination="
      + encodeURIComponent(location.latitude + "," + location.longitude);
  }
  function directionsFor(location, message, title) {
    if (location) truck = location;
    directions.hidden = !truck;
    if (!truck) return;
    $("[data-directions-title]").textContent = title || "Looks like you're not at our trailer yet.";
    $("[data-directions-message]").textContent = message || "Follow directions to our trailer's current stop.";
    $("[data-directions-link]").href = mapsUrl(truck);
  }
  function distanceMeters(a, b) {
    const rad = (n) => n * Math.PI / 180;
    const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
    const v = Math.sin(dLat / 2) ** 2
      + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v));
  }
  function getPosition() {
    if (!navigator.geolocation) return Promise.reject(new Error("This device can't share its location. Please collect your order at the window."));
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(({ coords, timestamp }) => {
        resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, capturedAt: timestamp });
      }, (error) => {
        reject(new Error(error.code === 1
          ? "Location access wasn't allowed. Enable it for this website and try again, or collect your order at the window."
          : "We couldn't get an accurate GPS position. Move to an open area and try again, or use the window."));
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
    });
  }

  async function load() {
    try {
      const response = await fetch("/api/pickup", {
        cache: "no-store", headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Pickup status unavailable");
      const state = await response.json();
      loading.hidden = true;
      if (!state.enabled) { closed.hidden = false; return; }
      if (!state.truck || !Number.isFinite(state.truck.latitude) || !Number.isFinite(state.truck.longitude)) {
        loading.hidden = false;
        loading.textContent = "Our trailer's live pin isn't published yet. Please visit the pickup window, or try again after the crew goes live.";
        return;
      }
      truck = state.truck;
      checkin.hidden = false;
    } catch {
      loading.textContent = "Car pickup check-in is unavailable right now. Please collect your order at the trailer window.";
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    feedback.textContent = "";
    directions.hidden = true;
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const vehicle = String(data.get("vehicle") || "").trim();
    if (name.length < 2 || vehicle.length < 3) {
      feedback.textContent = "Enter the name on your order and your vehicle description.";
      return;
    }
    if (!truck) {
      feedback.textContent = "Our live trailer location is unavailable. Please come to the window.";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Checking your location…";
    try {
      const position = await getPosition().catch((error) => {
        directionsFor(truck, "Use these directions to find our trailer.", "Need help finding us?");
        throw error;
      });
      if (!Number.isFinite(position.accuracy) || position.accuracy > 150) {
        feedback.textContent = "Your phone's location isn't precise enough. Try again outside, or come to the window.";
        directionsFor(truck, "You can get directions to our live trailer here.");
        return;
      }
      const distance = distanceMeters(position, truck);
      if (distance > 250 + Math.min(position.accuracy, 50)) {
        feedback.textContent = "It looks like you're at a different location. We haven't checked you in.";
        directionsFor(truck, "Follow the directions to where our trailer is parked.");
        return;
      }
      submit.textContent = "Letting Big Papa's know…";
      const response = await fetch("/api/pickup", {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, vehicle, website: data.get("website") || "",
          latitude: position.latitude, longitude: position.longitude,
          accuracy: position.accuracy, capturedAt: position.capturedAt,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.code === "GPS_TOO_FAR" || result.code === "GPS_INACCURATE"
            || result.code === "GPS_REQUIRED" || result.code === "NO_TRUCK_PIN") {
          directionsFor(result.truck || truck, result.message);
        }
        throw new Error(result.message || "Unable to check in. Please come to the trailer window.");
      }
      if (!result.received) throw new Error("Unable to check in. Please come to the window.");
      saveCustomerToken(result.statusToken, result.checkedInAt);
      startCustomerStatus();
      success.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (error) {
      feedback.textContent = error.message || "Location check failed. Please come to the trailer window.";
      if (!directions.hidden) directions.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } finally {
      submit.disabled = false;
      submit.textContent = "I'm parked — let Big Papa's know →";
    }
  });
  if (restoreCustomerToken()) {
    startCustomerStatus();
    void refreshCustomerStatus();
  } else {
    void load();
  }
})();