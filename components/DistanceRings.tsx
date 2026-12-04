import type { Point } from "@/lib/api";
import type { MapPoint } from "./mapPins";

// Fallback for browsers that can't draw the real map (WebGL switched off or unsupported): a
// schematic of you in the centre, rings every few miles, one numbered dot per hospital,
// coloured like its price. Pure SVG, so it always works. Dot numbers match the list.

const SIZE = 400;
const C = SIZE / 2;
const RINGS = [2, 5, 10, 15, 20, 30, 40, 60, 80];
const BAND_FILL = { low: "var(--good)", mid: "var(--muted)", high: "var(--high)" } as const;
const MILES_PER_DEG_LAT = 69.0;
const MILES_PER_DEG_LON_AT_EQUATOR = 69.17;

export default function DistanceRings({ origin, points }: { origin: Point; points: MapPoint[] }) {
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  // Flat projection around you: fine at city scale (an error well under 1% within 50 mi).
  const offset = (p: MapPoint) => ({
    dx: (p.lon - origin.lon) * MILES_PER_DEG_LON_AT_EQUATOR * cosLat,
    dy: (p.lat - origin.lat) * MILES_PER_DEG_LAT,
  });
  const extent = Math.max(6, ...points.map((p) => Math.hypot(offset(p).dx, offset(p).dy))) * 1.12;
  const scale = (C - 16) / extent; // pixels per mile

  return (
    <svg className="rings" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Hospitals around you, numbered as in the list">
      {RINGS.filter((m) => m <= extent && m >= extent / 7).map((m) => (
        <g key={m}>
          <circle cx={C} cy={C} r={m * scale} className="ring" />
          <text x={C + 4} y={C - m * scale + 12} className="ring-label">
            {m} mi
          </text>
        </g>
      ))}
      {/* Farthest first, so nearer (usually more relevant) dots sit on top. */}
      {[...points].reverse().map((p) => {
        const { dx, dy } = offset(p);
        const x = C + dx * scale;
        const y = C - dy * scale;
        return (
          <a key={p.n} href={`#row-${p.n}`}>
            <title>{`${p.n}. ${p.summary}`}</title>
            <circle cx={x} cy={y} r={10} fill={p.band ? BAND_FILL[p.band] : "var(--line)"} className="pin" />
            <text x={x} y={y + 3.5} className="pin-label">
              {p.n}
            </text>
          </a>
        );
      })}
      <circle cx={C} cy={C} r={6} className="you" />
      <text x={C + 10} y={C - 8} className="you-label">
        You
      </text>
    </svg>
  );
}
