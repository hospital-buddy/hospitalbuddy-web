"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import type { Point } from "@/lib/api";
import type { MapPoint } from "./mapPins";
import RasterMap from "./RasterMap";
import VectorMap from "./VectorMap";

export type { MapPoint } from "./mapPins";

// Picks the best map this browser can show, falling back step by step:
//   1. VectorMap: MapLibre + OpenFreeMap. Sharp at every zoom, but needs WebGL 2.
//   2. RasterMap: Leaflet + OpenStreetMap image tiles. No WebGL needed (this is how most
//      older map sites work, and what Google Maps falls back to).
//   3. `fallback`: the SVG ring diagram, if the tiles can't load either.
// Before JavaScript runs (and during server rendering) an empty, map-sized box holds the space.

function hasWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const noSubscribe = () => () => {};

export default function HospitalMap({
  origin,
  points,
  fallback,
}: {
  origin: Point;
  points: MapPoint[];
  fallback: ReactNode;
}) {
  // Decided once in the browser; on the server there's no canvas to test, so "pending".
  const webgl = useSyncExternalStore(noSubscribe, hasWebGL2, () => null);
  const [failed, setFailed] = useState<"vector" | "raster" | null>(null);

  if (webgl === null) return <div className="map-canvas" />;
  if (webgl && failed === null) return <VectorMap origin={origin} points={points} onFail={() => setFailed("vector")} />;
  if (failed !== "raster") return <RasterMap origin={origin} points={points} onFail={() => setFailed("raster")} />;
  return fallback;
}
