"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import type { Point } from "@/lib/api";
import { drawOrder, pinElement, youElement, type MapPoint } from "./mapPins";

// The main map (HospitalMap picks it when the browser has WebGL 2): MapLibre GL (open source)
// drawing OpenFreeMap tiles, which are free with no API key, no sign-up and no cookies
// (https://openfreemap.org). MapLibre adds the OpenStreetMap / OpenMapTiles credit itself,
// bottom right; it folds into an (i) button once the visitor moves the map.
//
// The library is ~300 KB, so it's imported inside the effect: it only downloads on pages that
// actually show a map (a location is set), after the price list is already on screen.

const STYLE = "https://tiles.openfreemap.org/styles/positron"; // pale, so coloured pins stand out

export default function VectorMap({ origin, points, onFail }: { origin: Point; points: MapPoint[]; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const [ready, setReady] = useState(false);
  const failRef = useRef(onFail);
  useEffect(() => {
    failRef.current = onFail;
  });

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
        new maplibre.Marker({ element: youElement() }).setLngLat([origin.lon, origin.lat]).addTo(created);

        lib.current = maplibre;
        map.current = created;
        setReady(true);
      } catch (err) {
        // e.g. WebGL present but too limited; HospitalMap then tries the image-tile map.
        console.warn("map unavailable:", err);
        if (!cancelled) failRef.current();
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
    for (const p of drawOrder(points)) {
      markers.push(new maplibre.Marker({ element: pinElement(p) }).setLngLat([p.lon, p.lat]).addTo(m));
      bounds.extend([p.lon, p.lat]);
    }
    m.fitBounds(bounds, { padding: 36, maxZoom: 13, duration: 0 });
    return () => markers.forEach((mk) => mk.remove());
  }, [ready, points, origin.lat, origin.lon]);

  return <div ref={box} className="map-canvas" />;
}
