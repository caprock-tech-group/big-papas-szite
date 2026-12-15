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
      checkin.hidden = true;
      success.hidden = false;
      success.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (error) {
      feedback.textContent = error.message || "Location check failed. Please come to the trailer window.";
      if (!directions.hidden) directions.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } finally {
      submit.disabled = false;
      submit.textContent = "I'm parked — let Big Papa's know →";
    }
  });
  void load();
})();