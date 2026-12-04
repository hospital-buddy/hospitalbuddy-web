// The map markers, shared by VectorMap (MapLibre) and RasterMap (Leaflet) so both look and
// behave the same: numbered pins coloured by price that jump to their row in the list, plus a
// dark "You" dot. Plain DOM elements, because both libraries take an element as a marker.

export type MapPoint = {
  n: number; // same number as in the list
  name: string;
  lat: number;
  lon: number;
  band: "low" | "mid" | "high" | null;
  summary: string; // "Piedmont Atlanta: $1,234, 0.6 mi" for the tooltip / screen readers
};

export function pinElement(p: MapPoint): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = `#row-${p.n}`;
  a.className = `map-pin ${p.band ? `band-${p.band}` : "band-none"}`;
  a.textContent = String(p.n);
  a.title = `${p.n}. ${p.summary}`;
  a.setAttribute("aria-label", `${p.n}. ${p.summary}. Jump to it in the list.`);
  return a;
}

export function youElement(): HTMLDivElement {
  const you = document.createElement("div");
  you.className = "map-you";
  you.title = "You";
  return you;
}

/** Farthest first, so nearer (usually more relevant) pins are drawn on top. */
export function drawOrder(points: MapPoint[]): MapPoint[] {
  return [...points].reverse();
}
