// The visitor's location, used to measure distance to each hospital.
//
// It lives in a cookie, not in the URL, so it isn't shared when someone copies a link and
// doesn't show up in server logs as part of the address. Coordinates are rounded to 2
// decimals (about 1 km): enough to rank hospitals by distance, not enough to pinpoint a home.

import type { Point } from "./api";

export const LOCATION_COOKIE = "hb_near";
export const LOCATION_MAX_AGE = 60 * 60 * 24 * 30; // remembered for 30 days
/** The distance slider's last stop, which means "any distance". */
export const ANY_DISTANCE = 100;

export type Origin = Point & {
  zip: string | null; // null when it came from the browser's "use my location"
  label: string; // "ZIP 30309" or "your location"
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function validPoint(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** Cookie value: "30309:33.8:-84.39" for a ZIP, ":33.8:-84.39" for "use my location". */
export function encodeOrigin(zip: string | null, p: Point): string {
  return `${zip ?? ""}:${round2(p.lat)}:${round2(p.lon)}`;
}

/** The cookie back into an Origin; anything malformed (edited by hand, old format) -> null. */
export function decodeOrigin(value: string | undefined): Origin | null {
  const m = value?.match(/^(\d{5})?:(-?\d{1,2}(?:\.\d+)?):(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = round2(Number(m[2]));
  const lon = round2(Number(m[3]));
  if (!validPoint(lat, lon)) return null;
  const zip = m[1] ?? null;
  return { lat, lon, zip, label: zip ? `ZIP ${zip}` : "your location" };
}
