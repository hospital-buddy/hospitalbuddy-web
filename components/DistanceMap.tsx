import type { HospitalPrice, Point } from "@/lib/api";
import { usd } from "@/lib/format";
import DistanceRings from "./DistanceRings";
import HospitalMap, { type MapPoint } from "./HospitalMap";

// The map beside the list: you, plus one numbered pin per hospital, coloured like its price.
// Pin numbers match the list; clicking one jumps to it. This part is a Server Component (the
// caption and legend need no JavaScript); the map itself is the client-side HospitalMap, with the
// SVG DistanceRings as a fallback for browsers that can't draw it.

export type MapPin = { row: HospitalPrice; n: number; price: number | null };

export default function DistanceMap({ origin, label, pins }: { origin: Point; label: string; pins: MapPin[] }) {
  // Plain data only: this crosses from the server to the browser.
  const points: MapPoint[] = pins
    .filter((p) => p.row.hospital.lat !== null && p.row.hospital.lon !== null)
    .map(({ row, n, price }) => ({
      n,
      name: row.hospital.hospital_name,
      lat: row.hospital.lat!,
      lon: row.hospital.lon!,
      band: row.price_band,
      summary: `${row.hospital.hospital_name}: ${usd(price)}${row.distance_mi !== null ? `, ${row.distance_mi} mi` : ""}`,
    }));

  return (
    <figure className="map card" aria-label={`Map of hospitals around ${label}, numbered as in the list`}>
      <figcaption>
        <strong>Map</strong>
        <span className="muted">{points.length} hospitals</span>
      </figcaption>
      <HospitalMap origin={origin} points={points} fallback={<DistanceRings origin={origin} points={points} />} />
      <div className="legend">
        <span>
          <i style={{ background: "var(--good)" }} />
          15%+ below median
        </span>
        <span>
          <i style={{ background: "var(--muted)" }} />
          Near median
        </span>
        <span>
          <i style={{ background: "var(--high)" }} />
          15%+ above median
        </span>
      </div>
    </figure>
  );
}
