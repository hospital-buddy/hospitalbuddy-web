"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

// Shown when the API can't be reached or answers with an error (e.g. database unavailable).
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="message">
      <h1>Prices are temporarily unavailable</h1>
      <p className="muted">We couldn&apos;t load prices just now. This usually fixes itself within a minute.</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        Try again
      </button>
    </section>
  );
}
