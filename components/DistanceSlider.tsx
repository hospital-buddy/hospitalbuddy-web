"use client";

import Form from "next/form";
import { useRef, useState } from "react";
import { ANY_DISTANCE as ANY } from "@/lib/location";

// "Distance": a slider from 1 to 99 miles, with the far right (ANY_DISTANCE) meaning "Any".
// The label follows the thumb while dragging; the prices reload only when it's let go (or
// after a pause in arrow-key presses), so dragging doesn't fire a request per mile.
//
// It's a small GET form, so the page reloads with ?within=N like every other option; the
// other choices ride along as hidden fields. Without JavaScript, a "Show" button submits it.

export default function DistanceSlider({
  action,
  value,
  keep,
}: {
  action: string;
  value: number | null; // null = any distance
  keep: Record<string, string>; // the other options to keep (payer, care, sort, order)
}) {
  const [miles, setMiles] = useState(value ?? ANY);
  const form = useRef<HTMLFormElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const sent = useRef(value ?? ANY);
  const latest = useRef(value ?? ANY);
  const keyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function submit() {
    clearTimeout(keyTimer.current);
    if (latest.current === sent.current) return;
    sent.current = latest.current;
    // "Any" sends no `within` at all (an input without a name isn't submitted), so the
    // address stays clean. Without JavaScript it's sent as 100, which the page also reads as any.
    if (range.current) range.current.name = latest.current >= ANY ? "" : "within";
    form.current?.requestSubmit();
  }

  const label = miles >= ANY ? "Any distance" : `Within ${miles} mi`;
  return (
    <Form ref={form} action={action} scroll={false} className="distance">
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <output className="distance-value" htmlFor="within-range" aria-live="polite">
        {label}
      </output>
      <input
        ref={range}
        id="within-range"
        type="range"
        name="within" // the page reads 100 ("Any") as no limit
        min={1}
        max={ANY}
        step={1}
        value={miles}
        aria-label="Maximum distance in miles"
        aria-valuetext={label}
        onChange={(e) => {
          latest.current = Number(e.target.value);
          setMiles(latest.current);
        }}
        onPointerUp={submit}
        // Arrow keys: wait for a short pause, so holding a key doesn't reload once per mile.
        onKeyUp={() => {
          clearTimeout(keyTimer.current);
          keyTimer.current = setTimeout(submit, 600);
        }}
        onBlur={submit}
      />
      <div className="distance-scale" aria-hidden="true">
        <span>1 mi</span>
        <span>50</span>
        <span>Any</span>
      </div>
      <noscript>
        <button type="submit" className="btn btn-sm btn-ghost">
          Show
        </button>
      </noscript>
    </Form>
  );
}
