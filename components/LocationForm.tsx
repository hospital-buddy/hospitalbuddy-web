"use client";

import { useActionState, useRef, useState } from "react";
import { clearLocation, setLocation, type LocationState } from "@/app/actions";

// "Your location": one ZIP field (with a x to clear it) and a "Use my location" button. Both
// save the location in a cookie through a Server Action (app/actions.ts); the page then
// re-renders with distances. Press Enter (or "Set", shown once you've typed) to save a ZIP.
// It works before JavaScript loads too: the form posts straight to the action. The page gives
// this component a `key` per location, so it starts fresh after every change.
export default function LocationForm({ current }: { current: { label: string; zip: string | null } | null }) {
  const [state, action, pending] = useActionState<LocationState, FormData>(setLocation, { error: null });
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [draft, setDraft] = useState(current?.zip ?? "");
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

  const error = state.error ?? geoError;
  const edited = draft !== (current?.zip ?? "");
  return (
    <form ref={formRef} action={action} className="loc-form">
      <div className="loc-row">
        <div className={`loc-field${error ? " invalid" : ""}`}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" />
            <circle cx="8" cy="6.5" r="1.8" />
          </svg>
          <input
            name="zip"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="\d{5}"
            maxLength={5}
            // With "Use my location" there's no ZIP to show; the placeholder says what's set.
            placeholder={current && !current.zip ? "Your location" : "ZIP code"}
            value={draft}
            aria-label="ZIP code"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "loc-error" : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              if (coordsRef.current) coordsRef.current.value = ""; // typing a ZIP wins
            }}
          />
          {current && (
            // Same form, different action: clears the saved location.
            <button type="submit" formAction={clearLocation} className="loc-clear" aria-label="Clear location">
              ×
            </button>
          )}
        </div>
        <input ref={coordsRef} type="hidden" name="coords" />
        {(edited || !current) && (
          <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
            {pending ? "…" : "Set"}
          </button>
        )}
        <button type="button" className="btn btn-sm btn-ghost loc-me" onClick={locateMe} disabled={locating || pending}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15" />
          </svg>
          {locating ? "Finding you…" : "Use my location"}
        </button>
      </div>
      {error && (
        <p id="loc-error" className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
