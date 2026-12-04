"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

// A compact dropdown for the comparison options (insurance, care setting, price, sort).
//
// - Every option is a link to the page with that option set, like the old button rows, so the
//   server re-renders the prices and the URL stays shareable.
// - It's built on <details>/<summary>, so it opens and closes even before JavaScript loads.
//   JavaScript adds: closing on an outside click or Escape, arrow-key movement, and the
//   search box (only for long lists, like insurers).
// - The list scrolls inside its own box; `overscroll-behavior: contain` (in CSS) stops the
//   page behind it from scrolling when the list reaches its end.

export type PickerOption = {
  key: string;
  text: string;
  hint?: string; // a short explanation under the option, or a count on the right
  href: string;
  side?: string; // small text on the right, e.g. "23 hospitals"
};

export default function Picker({
  label,
  current,
  options,
  activeKey,
  search,
}: {
  label: string;
  current: string; // what the closed dropdown shows
  options: PickerOption[];
  activeKey: string;
  search?: string; // placeholder; when given, a search box filters the options
}) {
  const box = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const listId = useId();

  // Close on a click or tap anywhere outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) box.current.open = false;
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // On opening, put the cursor in the search box, or on the selected option.
  useEffect(() => {
    if (!open || !box.current) return;
    const target =
      box.current.querySelector<HTMLElement>(".picker-search") ??
      box.current.querySelector<HTMLElement>("a[aria-current]") ??
      box.current.querySelector<HTMLElement>(".picker-list a");
    target?.focus({ preventScroll: true });
    box.current.querySelector("a[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [open]);

  const needle = normalize(q);
  const shown = needle ? options.filter((o) => normalize(o.text).includes(needle)) : options;

  function close(focusButton: boolean) {
    if (!box.current) return;
    box.current.open = false;
    if (focusButton) box.current.querySelector("summary")?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(box.current?.querySelectorAll<HTMLElement>(".picker-search, .picker-list a") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? Math.min(i + 1, items.length - 1) : Math.max(i - 1, 0);
    items[next]?.focus();
  }

  return (
    <details
      ref={box}
      className="picker"
      onToggle={(e) => {
        const isOpen = e.currentTarget.open;
        setOpen(isOpen);
        if (!isOpen) setQ("");
      }}
    >
      <summary aria-label={`${label}: ${current}`}>
        <span className="picker-current">{current}</span>
        <svg className="picker-chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <div className="picker-panel" onKeyDown={onKeyDown}>
        {search && (
          <input
            className="picker-search"
            type="search"
            placeholder={search}
            aria-label={search}
            aria-controls={listId}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              // Enter picks the first match.
              if (e.key === "Enter") {
                e.preventDefault();
                box.current?.querySelector<HTMLAnchorElement>(".picker-list a")?.click();
              }
            }}
          />
        )}
        <ul id={listId} className="picker-list" aria-label={label}>
          {shown.map((o) => (
            <li key={o.key}>
              <Link
                href={o.href}
                scroll={false}
                aria-current={o.key === activeKey ? "true" : undefined}
                onClick={() => close(false)}
              >
                <span className="picker-text">
                  {o.text}
                  {o.hint && <small>{o.hint}</small>}
                </span>
                {o.side && <span className="picker-side">{o.side}</span>}
              </Link>
            </li>
          ))}
          {shown.length === 0 && <li className="picker-empty">No match for “{q}”</li>}
        </ul>
      </div>
    </details>
  );
}

/** "Beech Street" and "beechstreet" both become "beechstreet", so spacing doesn't matter. */
function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}
