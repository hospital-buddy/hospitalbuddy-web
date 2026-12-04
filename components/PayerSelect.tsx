"use client";

import type { Payer } from "@/lib/api";

// Submits its form as soon as a different insurer is picked. Without JavaScript, the form's
// "Show" button does the same.
export default function PayerSelect({ payers, value }: { payers: Payer[]; value: string }) {
  return (
    <select
      name="payer"
      defaultValue={value}
      aria-label="Insurance"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      <option value="">No insurance / paying cash</option>
      {payers.map((p) => (
        <option key={p.payer} value={p.payer}>
          {p.payer} ({p.n_hospitals} {p.n_hospitals === 1 ? "hospital" : "hospitals"})
        </option>
      ))}
    </select>
  );
}
