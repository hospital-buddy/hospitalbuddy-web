import type { Basis, Setting } from "./api";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** 1710.72 -> "$1,711"; null -> "—" */
export function usd(n: number | null | undefined): string {
  return n === null || n === undefined ? "—" : dollars.format(n);
}

export const SETTING_LABEL: Record<Setting, string> = {
  outpatient: "Outpatient",
  inpatient: "Inpatient",
  both: "In- or outpatient",
  unspecified: "Setting not stated",
};

export function basisLabel(basis: Basis, payer: string | null): string {
  switch (basis) {
    case "cash":
      return "Cash price";
    case "negotiated":
      return "Typical insurer rate";
    case "gross":
      return "List price";
    case "payer":
      return `${payer ?? "Insurer"} rate`;
  }
}

/** The procedure's display name: plain-language name when we have one. */
export function procedureTitle(p: { name: string | null; description: string | null; code: string }) {
  return p.name ?? p.description ?? p.code;
}

/** 4.23 -> "4.2 mi"; null -> "" */
export function miles(n: number | null | undefined): string {
  return n === null || n === undefined ? "" : `${n.toFixed(1)} mi`;
}
