"use client";

import { useActionState, useRef, useState } from "react";
import { clearLocation, setLocation, type LocationState } from "@/app/actions";

// "Your location": a ZIP code box plus a "Use my location" button. Both save the location in a
// cookie through a Server Action (app/actions.ts); the page then re-renders with distances.
// The ZIP form also works before JavaScript loads (it posts straight to the action). The page
// gives this component a `key` per location, so it starts fresh after every change.
export default function LocationForm({ current }: { current: { label: string; zip: string | null } | null }) {
  const [state, action, pending] = useActionState<LocationState, FormData>(setLocation, { error: null });
  const [editing, setEditing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const coordsRef = useRef<HTMLInputElement>(null);

  function locateMe() {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Your browser can't share a location. Enter a ZIP code instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        // Rounded here too, so the precise position never leaves the browser.
        const r = (n: number) => Math.round(n * 100) / 100;
        coordsRef.current!.value = `${r(pos.coords.latitude)},${r(pos.coords.longitude)}`;
        formRef.current?.requestSubmit();
      },
      () => {
        setLocating(false);
        setGeoError("Couldn't get your location. Enter a ZIP code instead.");
      },
      { timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  }

  if (current && !editing && !state.error) {
    return (
      <div className="row loc-set">
        <span className="loc-label">
          Near <strong>{current.label}</strong>
        </span>
        <button type="button" className="link-btn" onClick={() => setEditing(true)}>
          Change
        </button>
        <form action={clearLocation}>
          <button type="submit" className="link-btn">
            Clear
          </button>
        </form>
      </div>
    );
  }

  const error = state.error ?? geoError;
  return (
    <form ref={formRef} action={action} className="loc-form">
      <div className="row">
        <input
          name="zip"
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="\d{5}"
          maxLength={5}
          placeholder="ZIP code"
          defaultValue={current?.zip ?? ""}
          aria-label="ZIP code"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "loc-error" : undefined}
          onInput={() => {
            if (coordsRef.current) coordsRef.current.value = ""; // typing a ZIP wins
          }}
        />
        <input ref={coordsRef} type="hidden" name="coords" />
        <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
          {pending ? "…" : "Set"}
        </button>
      </div>
      <button type="button" className="link-btn" onClick={locateMe} disabled={locating || pending}>
        {locating ? "Finding you…" : "Use my location"}
      </button>
      {error && (
        <p id="loc-error" className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
