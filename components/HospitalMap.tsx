"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import type { Point } from "@/lib/api";

// A real, zoomable street map: MapLibre GL (open source) drawing OpenFreeMap tiles, which are
// free with no API key, no sign-up and no cookies (https://openfreemap.org). MapLibre adds the
// required OpenStreetMap / OpenMapTiles credit itself, bottom right.
//
// The library is ~300 KB, so it's imported inside the effect: it only downloads on pages that
// actually show a map (a location is set), after the price list is already on screen.

const STYLE = "https://tiles.openfreemap.org/styles/positron"; // pale, so coloured pins stand out

export type MapPoint = {
  n: number; // same number as in the list
  name: string;
  lat: number;
  lon: number;
  band: "low" | "mid" | "high" | null;
  summary: string; // "Piedmont Atlanta: $1,234, 0.6 mi" for the tooltip / screen readers
};

export default function HospitalMap({ origin, points }: { origin: Point; points: MapPoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // 1. Create the map once per origin.
  useEffect(() => {
    let cancelled = false;
    let created: MapLibreMap | null = null;
    (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        // The worker file is copied to public/vendor/ by scripts/copy-maplibre-worker.mjs.
        maplibre.setWorkerUrl(`/vendor/maplibre-gl-worker-${maplibre.getVersion()}.mjs`);
        created = new maplibre.Map({
          container: box.current,
          style: STYLE,
          center: [origin.lon, origin.lat],
          zoom: 10,
          cooperativeGestures: true, // page scroll stays page scroll; ctrl/two fingers to zoom
          attributionControl: { compact: true },
        });
        created.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        created.on("error", (e) => console.warn("map:", e.error?.message));
        // On a narrow map the credits box would hide pins: collapse it to MapLibre's own (i)
        // button, which still shows the OpenStreetMap credit when tapped.
        const m = created;
        m.once("load", () => {
          if (m.getContainer().clientWidth < 500) {
            m.getContainer().querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
          }
        });

        const you = document.createElement("div");
        you.className = "map-you";
        you.title = "You";
        new maplibre.Marker({ element: you }).setLngLat([origin.lon, origin.lat]).addTo(created);

        lib.current = maplibre;
        map.current = created;
        setReady(true);
      } catch (err) {
        // Most often: WebGL is turned off or unsupported. The list still has every distance.
        console.warn("map unavailable:", err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      created?.remove();
      map.current = null;
      setReady(false);
    };
  }, [origin.lat, origin.lon]);

  // 2. Numbered pins, redrawn whenever the list changes (sort, insurer, distance filter).
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;

    const markers: Marker[] = [];
    const bounds = new maplibre.LngLatBounds([origin.lon, origin.lat], [origin.lon, origin.lat]);
    // Farthest first, so nearer (usually more relevant) pins sit on top.
    for (const p of [...points].reverse()) {
      const a = document.createElement("a");
      a.href = `#row-${p.n}`;
      a.className = `map-pin ${p.band ? `band-${p.band}` : "band-none"}`;
      a.textContent = String(p.n);
      a.title = `${p.n}. ${p.summary}`;
      a.setAttribute("aria-label", `${p.n}. ${p.summary}. Jump to it in the list.`);
      markers.push(new maplibre.Marker({ element: a }).setLngLat([p.lon, p.lat]).addTo(m));
      bounds.extend([p.lon, p.lat]);
    }
    m.fitBounds(bounds, { padding: 36, maxZoom: 13, duration: 0 });
    return () => markers.forEach((mk) => mk.remove());
  }, [ready, points, origin.lat, origin.lon]);

  if (failed) {
    return <p className="map-failed muted">The map couldn&apos;t load in this browser. Distances are in the list.</p>;
  }
  return <div ref={box} className="map-canvas" />;
}
