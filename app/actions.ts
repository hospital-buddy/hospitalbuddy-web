"use server";

// Server Actions for the location picker. Setting or deleting a cookie here makes Next.js
// re-render the current page with it, so prices re-sort by distance without a reload.

import { cookies } from "next/headers";
import { zipLocation } from "@/lib/api";
import { LOCATION_COOKIE, LOCATION_MAX_AGE, encodeOrigin, validPoint } from "@/lib/location";

export type LocationState = { error: string | null };

export async function setLocation(_prev: LocationState, form: FormData): Promise<LocationState> {
  // "Use my location" fills `coords` ("lat,lon"); otherwise the visitor typed a ZIP code.
  const coords = String(form.get("coords") ?? "").trim();
  const zip = String(form.get("zip") ?? "").trim();
  let value: string;

  if (coords) {
    const [lat, lon] = coords.split(",").map(Number);
    if (!validPoint(lat, lon)) return { error: "Couldn't read your location. Enter a ZIP code instead." };
    value = encodeOrigin(null, { lat, lon });
  } else {
    if (!/^\d{5}$/.test(zip)) return { error: "Enter a 5-digit ZIP code, e.g. 30309." };
    const point = await zipLocation(zip);
    if (!point) return { error: `We don't have ZIP ${zip}. HospitalBuddy covers Georgia for now.` };
    value = encodeOrigin(zip, point);
  }

  (await cookies()).set(LOCATION_COOKIE, value, {
    maxAge: LOCATION_MAX_AGE,
    httpOnly: true, // page scripts never need to read it
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return { error: null };
}

export async function clearLocation(): Promise<void> {
  (await cookies()).delete(LOCATION_COOKIE);
}
