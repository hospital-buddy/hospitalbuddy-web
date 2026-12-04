import type { HospitalPrice, Point } from "@/lib/api";
import { usd } from "@/lib/format";

// A schematic "distance map" (idea from the first HospitalBuddy prototype): you in the centre,
// rings every few miles, one numbered dot per hospital, coloured like its price. No map tiles,
// so nothing to load or pay for. Dot numbers match the list; clicking one jumps to it.

const SIZE = 400;
const C = SIZE / 2;
const RINGS = [2, 5, 10, 15, 20, 30, 40, 60, 80];
const BAND_FILL = { low: "var(--good)", mid: "var(--muted)", high: "var(--high)" } as const;

export type MapPin = { row: HospitalPrice; n: number; price: number | null };

export default function DistanceMap({ origin, label, pins }: { origin: Point; label: string; pins: MapPin[] }) {
  const placed = pins.filter((p) => p.row.distance_mi !== null && p.row.hospital.lat !== null);
  const extent = Math.max(6, ...placed.map((p) => p.row.distance_mi!)) * 1.12;
  const scale = (C - 16) / extent; // pixels per mile
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  // Flat projection around you: fine at city scale (an error well under 1% within 50 mi).
  const project = (lat: number, lon: number) => [
    C + (lon - origin.lon) * 69.17 * cosLat * scale,
    C - (lat - origin.lat) * 69.0 * scale,
  ];

  return (
    <figure className="map card">
      <figcaption>
        <strong>Distance map</strong>
        <span className="muted">{placed.length} hospitals</span>
      </figcaption>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Hospitals around ${label}, numbered as in the list`}>
        {RINGS.filter((m) => m <= extent && m >= extent / 7).map((m) => (
          <g key={m}>
            <circle cx={C} cy={C} r={m * scale} className="ring" />
            <text x={C + 4} y={C - m * scale + 12} className="ring-label">
              {m} mi
            </text>
          </g>
        ))}
        {/* Farthest first, so nearer (usually more relevant) dots sit on top. */}
        {[...placed].reverse().map(({ row, n, price }) => {
          const [x, y] = project(row.hospital.lat!, row.hospital.lon!);
          return (
            <a key={n} href={`#row-${n}`}>
              <title>{`${n}. ${row.hospital.hospital_name}: ${usd(price)}, ${row.distance_mi} mi`}</title>
              <circle cx={x} cy={y} r={10} fill={row.price_band ? BAND_FILL[row.price_band] : "var(--line)"} className="pin" />
              <text x={x} y={y + 3.5} className="pin-label">
                {n}
              </text>
            </a>
          );
        })}
        <circle cx={C} cy={C} r={6} className="you" />
        <text x={C + 10} y={C - 8} className="you-label">
          You
        </text>
      </svg>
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
