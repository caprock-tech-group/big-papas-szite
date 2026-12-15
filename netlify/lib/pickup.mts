import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getDeployStore, getStore } from "@netlify/blobs";

const KEY = "current";
const MAX_ARRIVALS = 80;
const ACTIVE_MS = 3 * 60 * 60 * 1000;
const RETAIN_MS = 6 * 60 * 60 * 1000;
const STORE = "big-papas-warm-car-pickup";
export type Arrival = {
  id: string;
  name: string;
  vehicle: string;
  arrivedAt: string;
  status: "waiting" | "coming_out" | "delivered";
  deliveredAt: string | null;
  comingOutAt?: string | null;
  tokenHash?: string;
};
type State = { enabled: boolean; revision: number; updatedAt: string; arrivals: Arrival[] };
const initial = (): State => ({ enabled: false, revision: 0, updatedAt: new Date(0).toISOString(), arrivals: [] });

function store(preview = false) {
  // Preview changes must never alter the live pickup queue or toggle.
  return preview || process.env.CONTEXT === "deploy-preview"
    ? getDeployStore({ name: STORE, consistency: "strong" })
    : getStore({ name: STORE, consistency: "strong" });
}
export function cleanText(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : "";
}
function normalize(raw: unknown): State {
  const obj = raw && typeof raw === "object" ? raw as Partial<State> : {};
  return {
    enabled: obj.enabled === true,
    revision: Number.isSafeInteger(obj.revision) && (obj.revision as number) >= 0 ? obj.revision as number : 0,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : new Date(0).toISOString(),
    arrivals: Array.isArray(obj.arrivals) ? obj.arrivals.filter((a): a is Arrival =>
      !!a && typeof a.id === "string" && typeof a.arrivedAt === "string" &&
      (a.status === "waiting" || a.status === "coming_out" || a.status === "delivered") &&
      typeof a.name === "string" && typeof a.vehicle === "string").slice(-MAX_ARRIVALS) : [],
  };
}
function trim(state: State): State {
  const now = Date.now();
  return { ...state, arrivals: state.arrivals.filter(a => {
    const t = Date.parse(a.arrivedAt);
    return Number.isFinite(t) && now - t >= -60_000 && now - t < RETAIN_MS;
  }).slice(-MAX_ARRIVALS) };
}
export async function readPickup(preview = false): Promise<State> {
  const stored = await store(preview).get(KEY, { type: "json", consistency: "strong" });
  return trim(normalize(stored));
}
// ETag conditional writes prevent simultaneous arrivals from overwriting one another.
async function update(mutator: (current: State) => State | null, preview = false): Promise<State | null> {
  for (let attempt = 0; attempt < 7; attempt++) {
    const entry = await store(preview).getWithMetadata(KEY, { type: "json", consistency: "strong" });
    const previous = trim(normalize(entry?.data));
    const next = mutator(previous);
    if (!next) return null;
    next.revision = previous.revision + 1;
    next.updatedAt = new Date().toISOString();
    const result = await store(preview).setJSON(KEY, next, entry
      ? { onlyIfMatch: entry.etag }
      : { onlyIfNew: true });
    if (result.modified) return next;
  }
  throw new Error("PICKUP_BUSY");
}
export async function setPickupEnabled(enabled: boolean, preview = false) {
  return update(s => ({ ...s, enabled }), preview);
}
export async function addArrival(name: unknown, vehicle: unknown, preview = false) {
  const safeName = cleanText(name, 70);
  const safeVehicle = cleanText(vehicle, 90);
  if (safeName.length < 2 || safeVehicle.length < 3) throw new Error("INVALID_FIELDS");
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date().toISOString();
  const result = await update(state => {
    if (!state.enabled) return null;
    // Limit repeated submissions with identical ticket name + vehicle to one per 12 minutes.
    const duplicate = state.arrivals.some(a => a.status !== "delivered" &&
      a.name.toLowerCase() === safeName.toLowerCase() &&
      a.vehicle.toLowerCase() === safeVehicle.toLowerCase() &&
      Date.now() - Date.parse(a.arrivedAt) < 12 * 60_000);
    if (duplicate) throw new Error("ALREADY_CHECKED_IN");
    const waiting = state.arrivals.filter(a => a.status !== "delivered" &&
      Date.now() - Date.parse(a.arrivedAt) < ACTIVE_MS);
    if (waiting.length >= 35) throw new Error("QUEUE_FULL");
    return { ...state, arrivals: [...state.arrivals, {
      id, name: safeName, vehicle: safeVehicle, arrivedAt: now,
      status: "waiting" as const, deliveredAt: null, comingOutAt: null, tokenHash,
    }].slice(-MAX_ARRIVALS) };
  }, preview);
  if (!result) throw new Error("PICKUP_DISABLED");
  return { id, token, arrivedAt: now };
}
export function customerPickupStatus(state: State, token: unknown) {
  // Status tokens are never exposed through the staff API, URLs or logs.
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const arrival = state.arrivals.find(a => a.tokenHash === hash);
  return arrival ? { status: arrival.status, updatedAt: arrival.comingOutAt || arrival.deliveredAt || arrival.arrivedAt } : null;
}

export async function markComingOut(id: unknown, preview = false) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("INVALID_ID");
  const result = await update(s => {
    if (!s.arrivals.some(a => a.id === id && a.status === "waiting")) return null;
    return { ...s, arrivals: s.arrivals.map(a => a.id === id
      ? { ...a, status: "coming_out" as const, comingOutAt: new Date().toISOString() }
      : a) };
  }, preview);
  if (!result) throw new Error("NOT_WAITING");
  return result;
}

export async function deliverArrival(id: unknown, preview = false) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("INVALID_ID");
  const result = await update(s => {
    if (!s.arrivals.some(a => a.id === id && a.status !== "delivered")) return null;
    return { ...s, arrivals: s.arrivals.map(a =>
      a.id === id ? { ...a, status: "delivered" as const, deliveredAt: new Date().toISOString() } : a) };
  }, preview);
  if (!result) throw new Error("NOT_FOUND");
  return result;
}
export function pickupQueue(state: State) {
  return state.arrivals.filter(a => a.status !== "delivered" &&
    Date.now() - Date.parse(a.arrivedAt) < ACTIVE_MS).sort((a,b) => a.arrivedAt.localeCompare(b.arrivedAt)).map(({ tokenHash: _secret, ...arrival }) => arrival);
}
