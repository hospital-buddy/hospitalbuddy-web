// Client for the HospitalBuddy API (hospitalbuddy-api, FastAPI on Render).
//
// Only Server Components call these functions: the request goes from the Next.js server to
// the API, never from the visitor's browser, so API_URL stays private and CORS isn't needed.
// Prices change at most monthly, so each answer is cached for hours ("use cache").

import { cacheLife } from "next/cache";

const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

// Response shapes: mirror app/schemas.py in hospitalbuddy-api.
export type Procedure = {
  code: string;
  code_type: string;
  name: string | null; // plain-language name (CMS shoppable services only)
  description: string | null; // how hospitals usually word it
  category: string | null;
  shoppable: boolean;
  n_hospitals: number;
};

export type HospitalSummary = {
  hospital_id: string;
  hospital_name: string;
  system_name: string;
  hospital_type: string;
  address: string | null;
  county: string | null;
  region: string | null;
  lat: number | null;
  lon: number | null;
  google_place_id: string | null; // exact Google Maps listing, when the pipeline found one
  file_last_updated: string | null; // "2026-07-01": the date inside the hospital's price file
  mrf_url: string; // the hospital's published price file (often a very large CSV/JSON)
};

export type Setting = "outpatient" | "inpatient" | "both" | "unspecified";
export type Basis = "cash" | "negotiated" | "gross" | "payer";

export type HospitalPrice = {
  hospital: HospitalSummary;
  setting: Setting;
  description: string | null;
  gross: number | null;
  cash: number | null;
  negotiated_median: number | null;
  negotiated_min: number | null;
  negotiated_max: number | null;
  n_payers: number;
  payer_rate: number | null;
  payer_plans: number | null;
  distance_mi: number | null; // straight-line miles from the given location
  value_rank: number | null; // 1 = best mix of price and distance
  price_band: "low" | "mid" | "high" | null; // vs the median of the rows shown
};

export type Order = "price" | "distance" | "value";
export type Point = { lat: number; lon: number };

export type PriceComparison = {
  procedure: Procedure;
  basis: Basis;
  order: Order;
  payer: string | null;
  region: string | null;
  origin: Point | null;
  within_mi: number | null;
  stats: { n_hospitals: number; min: number | null; median: number | null; max: number | null };
  prices: HospitalPrice[];
};

export type Payer = { payer: string; n_hospitals: number };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | string[] | null | undefined>;

async function get<T>(path: string, query: Query = {}): Promise<T | null> {
  const url = new URL(API_URL + path);
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === "") continue;
    for (const v of Array.isArray(value) ? value : [value]) url.searchParams.append(key, String(v));
  }
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (res.status === 404) return null; // e.g. a code we have no prices for
  if (!res.ok) throw new ApiError(res.status, `API ${res.status} for ${url.pathname}`);
  return (await res.json()) as T;
}

export async function searchProcedures(q: string): Promise<Procedure[]> {
  "use cache";
  cacheLife("hours");
  return (await get<Procedure[]>("/procedures", { q, limit: 50 })) ?? [];
}

export async function shoppableProcedures(): Promise<Procedure[]> {
  "use cache";
  cacheLife("hours");
  return (await get<Procedure[]>("/procedures", { shoppable: true, limit: 100 })) ?? [];
}

// The web app's care-setting toggle. "both" and "unspecified" rows apply to either setting,
// so they're included in each; the API filters and computes the stats in SQL.
export type CareFilter = "all" | "outpatient" | "inpatient";
const SETTINGS: Record<CareFilter, Setting[] | null> = {
  all: null,
  outpatient: ["outpatient", "both", "unspecified"],
  inpatient: ["inpatient", "both", "unspecified"],
};

export async function comparePrices(args: {
  code: string;
  codeType: string;
  payer: string | null;
  care: CareFilter;
  basis: Basis | null;
  // The visitor's location, already rounded (see lib/location.ts). Without it, the API
  // can't measure distance, so `within` and `order` other than "price" are dropped.
  origin: Point | null;
  within: number | null;
  order: Order;
}): Promise<PriceComparison | null> {
  "use cache";
  cacheLife("hours");
  const o = args.origin;
  return get<PriceComparison>("/prices", {
    code: args.code,
    code_type: args.codeType,
    payer: args.payer,
    setting: SETTINGS[args.care],
    basis: args.basis,
    lat: o?.lat,
    lon: o?.lon,
    within: o ? args.within : null,
    order: o ? args.order : "price",
    limit: 200,
  });
}

/** A Georgia ZIP code's centre point, or null if the API doesn't know it. */
export async function zipLocation(zip: string): Promise<Point | null> {
  "use cache";
  cacheLife("days");
  return get<Point>(`/locations/zip/${encodeURIComponent(zip)}`);
}

export async function payersFor(code: string, codeType: string): Promise<Payer[]> {
  "use cache";
  cacheLife("hours");
  return (await get<Payer[]>("/payers", { code, code_type: codeType })) ?? [];
}
