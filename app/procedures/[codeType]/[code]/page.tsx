import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PayerSelect from "@/components/PayerSelect";
import {
  comparePrices,
  payersFor,
  type Basis,
  type CareFilter,
  type HospitalPrice,
  type PriceComparison,
} from "@/lib/api";
import { SETTING_LABEL, basisLabel, procedureTitle, usd } from "@/lib/format";

type Props = PageProps<"/procedures/[codeType]/[code]">;

export default function ProcedurePage(props: Props) {
  return (
    <>
      <p className="back">
        <Link href="/">← All procedures</Link>
      </p>
      {/* The code and filters come from the URL, known only per request; prices stream in.
          On a cold API (Render's free plan sleeps) this fallback can show for ~50 seconds. */}
      <Suspense fallback={<p className="loading">Loading prices…</p>}>
        <Comparison params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const CARE: CareFilter[] = ["all", "outpatient", "inpatient"];
const CARE_LABEL: Record<CareFilter, string> = { all: "All", outpatient: "Outpatient", inpatient: "Inpatient" };
const BASES: Basis[] = ["cash", "negotiated", "gross", "payer"];

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function Comparison({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { codeType, code } = await params;
  const query = await searchParams;
  const payer = first(query.payer)?.trim() || null;
  const careRaw = first(query.care) as CareFilter | undefined;
  const care: CareFilter = careRaw && CARE.includes(careRaw) ? careRaw : "all";
  const sortRaw = first(query.sort) as Basis | undefined;
  // "Sort by insurer" only makes sense once an insurer is chosen.
  const sort = sortRaw && BASES.includes(sortRaw) && (sortRaw !== "payer" || payer) ? sortRaw : null;

  const codeT = decodeURIComponent(codeType);
  const codeV = decodeURIComponent(code);
  // Both requests go out at once.
  const [data, payers] = await Promise.all([
    comparePrices({ code: codeV, codeType: codeT, payer, care, basis: sort }),
    payersFor(codeV, codeT),
  ]);
  if (!data) notFound();

  const path = `/procedures/${codeType}/${code}`;
  const href = (over: { payer?: string | null; care?: CareFilter; sort?: Basis | null }) => {
    const next = { payer, care, sort, ...over };
    const qs = new URLSearchParams();
    if (next.payer) qs.set("payer", next.payer);
    if (next.care !== "all") qs.set("care", next.care);
    if (next.sort) qs.set("sort", next.sort);
    const s = qs.toString();
    return s ? `${path}?${s}` : path;
  };

  const p = data.procedure;
  const sortOptions: Basis[] = payer ? ["payer", "cash", "negotiated", "gross"] : ["cash", "negotiated", "gross"];

  return (
    <>
      <header className="proc-head">
        <span className="eyebrow">{p.category ?? "Procedure"}</span>
        <h1>{procedureTitle(p)}</h1>
        <p className="muted">
          {p.code_type} {p.code}
          {p.name && p.description ? ` · hospitals list it as “${p.description}”` : ""}
        </p>
      </header>

      <section className="controls card">
        <Form action={path} className="control">
          <label>Your insurance</label>
          <div className="row">
            <PayerSelect payers={payers} value={payer ?? ""} />
            {care !== "all" && <input type="hidden" name="care" value={care} />}
            <noscript>
              <button type="submit" className="btn btn-sm btn-ghost">
                Show
              </button>
            </noscript>
          </div>
        </Form>
        <div className="control">
          <label>Care setting</label>
          <nav className="seg" aria-label="Care setting">
            {CARE.map((c) => (
              <Link key={c} href={href({ care: c })} className={c === care ? "active" : ""} scroll={false}>
                {CARE_LABEL[c]}
              </Link>
            ))}
          </nav>
        </div>
        <div className="control">
          <label>Sort by</label>
          <nav className="seg" aria-label="Sort by">
            {sortOptions.map((b) => (
              <Link
                key={b}
                href={href({ sort: b })}
                className={b === data.basis ? "active" : ""}
                scroll={false}
              >
                {basisLabel(b, payer)}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <Summary data={data} />
      <Explainer />

      <ol className="results">
        {data.prices.map((row) => (
          <PriceRow
            key={`${row.hospital.hospital_id}-${row.setting}`}
            row={row}
            data={data}
            // Every hospital tied for the lowest price gets the badge, not just the first.
            lowest={data.stats.min !== null && basisValue(row, data.basis) === data.stats.min}
          />
        ))}
      </ol>
    </>
  );
}

function basisValue(row: HospitalPrice, basis: Basis): number | null {
  return { cash: row.cash, negotiated: row.negotiated_median, gross: row.gross, payer: row.payer_rate }[basis];
}

function Summary({ data }: { data: PriceComparison }) {
  const { stats, basis, payer } = data;
  const what = {
    cash: "a cash price",
    negotiated: "insurer rates",
    gross: "a list price",
    payer: `a rate for ${payer}`,
  }[basis];
  if (!stats.n_hospitals) {
    return <p className="summary">No hospital here publishes {what} for this procedure.</p>;
  }
  return (
    <p className="summary">
      <strong>{stats.n_hospitals}</strong> {stats.n_hospitals === 1 ? "hospital publishes" : "hospitals publish"}{" "}
      {what}: lowest <strong>{usd(stats.min)}</strong> · median <strong>{usd(stats.median)}</strong> · highest{" "}
      <strong>{usd(stats.max)}</strong>
    </p>
  );
}

function PriceRow({ row, data, lowest }: { row: HospitalPrice; data: PriceComparison; lowest: boolean }) {
  const main = basisValue(row, data.basis);
  const h = row.hospital;
  return (
    <li className={`result card${lowest ? " best" : ""}`}>
      <div className="r-info">
        <div className="r-title">
          <strong>{h.hospital_name}</strong>
          {lowest && <span className="badge">Lowest</span>}
          <span className="pill">{SETTING_LABEL[row.setting]}</span>
        </div>
        <div className="r-meta">
          {h.system_name}
          {h.address ? ` · ${h.address}` : ""}
        </div>
        <dl className="r-other">
          {data.payer && data.basis !== "payer" && <Other label={`${data.payer}`} value={row.payer_rate} />}
          {data.basis !== "cash" && <Other label="Cash" value={row.cash} />}
          {data.basis !== "negotiated" && (
            <Other
              label="Insurers"
              value={row.negotiated_median}
              extra={
                row.negotiated_min !== null && row.negotiated_max !== null && row.negotiated_min !== row.negotiated_max
                  ? `${usd(row.negotiated_min)}–${usd(row.negotiated_max)}`
                  : undefined
              }
            />
          )}
          {data.basis !== "gross" && <Other label="List" value={row.gross} />}
        </dl>
      </div>
      <div className="r-price">
        {main === null ? (
          <span className="amt none">Not published</span>
        ) : (
          <span className="amt">{usd(main)}</span>
        )}
        <small>
          {basisLabel(data.basis, data.payer)}
          {data.basis === "payer" && row.payer_plans ? ` · ${row.payer_plans} plan${row.payer_plans > 1 ? "s" : ""}` : ""}
        </small>
      </div>
    </li>
  );
}

function Other({ label, value, extra }: { label: string; value: number | null; extra?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {usd(value)}
        {extra && value !== null ? <span className="muted"> ({extra})</span> : null}
      </dd>
    </div>
  );
}

function Explainer() {
  return (
    <details className="explainer">
      <summary>What do these prices mean?</summary>
      <ul>
        <li>
          <strong>Cash price</strong>: the discounted price the hospital charges if you pay yourself, without
          insurance.
        </li>
        <li>
          <strong>Insurer rate</strong>: what an insurance company has agreed to pay the hospital. What you owe
          depends on your plan (deductible, coinsurance). “Insurers” shows the middle rate across all insurers, with
          the range in brackets.
        </li>
        <li>
          <strong>List price</strong>: the hospital&apos;s full, undiscounted charge. Few people pay it.
        </li>
        <li>
          <strong>Setting</strong>: some hospitals price a procedure differently as an outpatient visit or during a
          hospital stay, so the same hospital can appear twice.
        </li>
      </ul>
    </details>
  );
}
