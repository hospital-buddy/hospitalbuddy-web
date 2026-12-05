"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

// The results area: a heading with the count, the hospital list and (with a location) the map.
//
// Wide screens show the list and map side by side. Phones show one at a time with a
// List / Map switch, list first: the map no longer pushes the prices below the fold. The map
// is only mounted while it's shown, so it measures its box correctly when it appears.
// Tapping a pin switches back to the list and scrolls to that hospital.

const NARROW = "(max-width: 760px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export default function CompareView({
  title,
  count,
  list,
  map,
}: {
  title: string;
  count: number;
  list: ReactNode;
  map: ReactNode | null; // null without a location
}) {
  // On the server (and before hydration) we don't know the width: assume wide, and let CSS
  // stack the two on phones until JavaScript takes over.
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches, () => false);
  const [view, setView] = useState<"list" | "map">("list");
  const showList = !narrow || !map || view === "list";
  const showMap = map && (!narrow || view === "map");

  // A pin (a link to #row-N, on any of the maps) was tapped: show the list, then scroll to
  // that hospital. Handled as a click rather than a hash change, so tapping the same pin
  // twice still works.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#row-"]');
      if (!a) return;
      e.preventDefault();
      const id = a.getAttribute("href")!.slice(1);
      setView("list");
      // Two frames: one for React to render the list, one for layout.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          // Setting the hash scrolls there and highlights the card (:target). It's cleared
          // first, so the same pin twice (or a card redrawn since) still gets the highlight.
          history.replaceState(null, "", location.pathname + location.search);
          location.hash = id;
        }),
      );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <section aria-label="Hospitals">
      <div className="results-head">
        <h2>
          {title} <span className="muted">({count})</span>
        </h2>
        {map && narrow && (
          <div className="view-switch" role="group" aria-label="Show as">
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
              List
            </button>
            <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>
              Map
            </button>
          </div>
        )}
      </div>
      <div className={map ? "compare with-map" : "compare"}>
        {showList && list}
        {showMap && map}
      </div>
    </section>
  );
}
