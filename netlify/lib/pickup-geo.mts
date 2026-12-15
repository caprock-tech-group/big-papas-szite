const EARTH_RADIUS_METERS = 6371000;
export const MAX_DISTANCE_METERS = 250;
export const MAX_ACCURACY_METERS = 150;

function rad(degrees: number) { return degrees * Math.PI / 180; }

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function verifyPickupPosition(
  position: { latitude?: unknown; longitude?: unknown; accuracy?: unknown; capturedAt?: unknown },
  truck: { latitude: number; longitude: number },
  now = Date.now(),
): { ok: true; distance: number } | { ok: false; code: "GPS_REQUIRED" | "GPS_INACCURATE" | "GPS_TOO_FAR" } {
  const lat = finiteNumber(position.latitude), lng = finiteNumber(position.longitude);
  const accuracy = finiteNumber(position.accuracy), capturedAt = finiteNumber(position.capturedAt);
  if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180
    || capturedAt === null || capturedAt > now + 10_000 || now - capturedAt > 90_000) {
    return { ok: false, code: "GPS_REQUIRED" };
  }
  if (accuracy === null || accuracy < 0 || accuracy > MAX_ACCURACY_METERS) {
    return { ok: false, code: "GPS_INACCURATE" };
  }
  const distance = distanceMeters(lat, lng, truck.latitude, truck.longitude);
  // Permit a small accuracy margin for customers parked on the far side of a lot.
  if (distance > MAX_DISTANCE_METERS + Math.min(accuracy, 50)) {
    return { ok: false, code: "GPS_TOO_FAR" };
  }
  return { ok: true, distance: Math.round(distance) };
}
