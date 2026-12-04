"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import type { Point } from "@/lib/api";
import { drawOrder, pinElement, youElement, type MapPoint } from "./mapPins";

// The map for browsers without WebGL: Leaflet (~40 KB) laying out ready-made map images from
// OpenStreetMap's tile server. Their policy (operations.osmfoundation.org/policies/tiles)
// allows this with conditions we follow: HTTPS, the credit always visible (Leaflet's default
// box, bottom right), browser-default Referer, and only the tiles on screen: no prefetching,
// no offline copies. It's best-effort with no guarantee, which is fine for a fallback.

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function RasterMap({ origin, points, onFail }: { origin: Point; points: MapPoint[]; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const lib = useRef<typeof Leaflet | null>(null);
  const [ready, setReady] = useState(false);
  const failRef = useRef(onFail);
  useEffect(() => {
    failRef.current = onFail;
  });

  // 1. Create the map once per origin.
  useEffect(() => {
    let cancelled = false;
    let created: Leaflet.Map | null = null;
    (async () => {
      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !box.current) return;
        created = L.map(box.current, {
          center: [origin.lat, origin.lon],
          zoom: 10,
          scrollWheelZoom: false, // page scroll stays page scroll; use +/- or pinch
          dragging: !L.Browser.mobile, // one finger scrolls the page on phones; two fingers pinch
        });
        created.attributionControl.setPrefix(false);
        // If tiles keep failing and none ever loads, give up and show the ring diagram.
        let loaded = 0;
        let errors = 0;
        L.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT })
          .on("tileload", () => loaded++)
          .on("tileerror", () => {
            if (++errors >= 4 && loaded === 0) failRef.current();
          })
          .addTo(created);
        L.marker([origin.lat, origin.lon], {
          icon: L.divIcon({ html: youElement(), className: "map-marker", iconSize: [20, 20] }),
          keyboard: false,
          zIndexOffset: 1000,
        }).addTo(created);

        lib.current = L;
        map.current = created;
        setReady(true);
      } catch (err) {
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
    const L = lib.current;
    if (!ready || !m || !L) return;
    const layer = L.layerGroup().addTo(m);
    const bounds = L.latLngBounds([[origin.lat, origin.lon]]);
    for (const p of drawOrder(points)) {
      // keyboard: false because the pin itself is a link, already reachable with Tab.
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({ html: pinElement(p), className: "map-marker", iconSize: [24, 24] }),
        keyboard: false,
      }).addTo(layer);
      bounds.extend([p.lat, p.lon]);
    }
    m.fitBounds(bounds, { padding: [36, 36], maxZoom: 13, animate: false });
    return () => {
      layer.remove();
    };
  }, [ready, points, origin.lat, origin.lon]);

  return <div ref={box} className="map-canvas" />;
}
