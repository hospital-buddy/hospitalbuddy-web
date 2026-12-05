// Small line icons, drawn inline (no icon font or library to download). They inherit the text
// colour and are hidden from screen readers: the text next to each one carries the meaning.

const PATHS = {
  // A price tag: "lowest" / "top pick".
  tag: (
    <>
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
      <circle cx="8" cy="8" r="1.5" />
    </>
  ),
  // Bars of different heights: a price range.
  range: <path d="M5 20V12M10 20V6M15 20V10M20 20V3" />,
  pin: (
    <>
      <path d="M12 22s7-6.4 7-12a7 7 0 0 0-14 0c0 5.6 7 12 7 12Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  // A scanner ring with a table: MRI / CT.
  scan: (
    <>
      <circle cx="12" cy="11" r="7" />
      <circle cx="12" cy="11" r="3" />
      <path d="M3 21h18" />
    </>
  ),
  // A test tube: lab tests.
  tube: <path d="M9 3h6M10 3v13a2 2 0 0 0 4 0V3M10 11h4" />,
  // A heart with a pulse line.
  heart: (
    <>
      <path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20Z" />
      <path d="M7 12h3l1.5-2.5 2 4L15 12h2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.01" />
    </>
  ),
  chevron: <path d="m9 6 6 6-6 6" />,
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
