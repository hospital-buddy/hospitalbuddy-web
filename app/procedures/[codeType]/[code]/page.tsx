import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CompareView from "@/components/CompareView";
import DistanceMap, { type MapPin } from "@/components/DistanceMap";
import DistanceSlider from "@/components/DistanceSlider";
import Icon from "@/components/Icon";
import LocationForm from "@/components/LocationForm";
import Picker from "@/components/Picker";
import {
  comparePrices,
  payersFor,
  type Basis,
  type CareFilter,
  type HospitalPrice,
  type Order,
  type PriceComparison,
} from "@/lib/api";
import { SETTING_LABEL, basisLabel, fileDate, miles, procedureTitle, usd } from "@/lib/format";
import { ANY_DISTANCE, LOCATION_COOKIE, decodeOrigin, type Origin } from "@/lib/location";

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
const ORDERS: Order[] = ["price", "distance", "value"];
// "Price + distance" rather than "best value": it ranks on price and distance only, not quality.
const ORDER_LABEL: Record<Order, string> = { price: "Lowest price", distance: "Nearest", value: "Price + distance" };
const ORDER_HINT: Record<Order, string> = {
  price: "Cheapest first",
  distance: "Closest first (straight line)",
  value: "Price counts 65%, distance 35% (not quality)",
};
const CARE_HINT: Record<CareFilter, string> = {
  all: "Outpatient and inpatient prices",
  outpatient: "You go home the same day",
  inpatient: "You're admitted to the hospital",
};

function basisHint(b: Basis, payer: string | null): string {
  switch (b) {
    case "payer":
      return `What ${payer ?? "this insurer"} agreed to pay each hospital`;
    case "cash":
      return "The discounted price if you pay yourself";
    case "negotiated":
      return "Middle of insurers' agreed rates, not your out-of-pocket cost";
    case "gross":
      return "The full charge before any discount";
  }
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

type View = { payer: string | null; care: CareFilter; sort: Basis | null; within: number | null; order: Order };

async function Comparison({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { codeType, code } = await params;
  const query = await searchParams;
  const origin = decodeOrigin((await cookies()).get(LOCATION_COOKIE)?.value);

  const payer = first(query.payer)?.trim() || null;
  const careRaw = first(query.care) as CareFilter | undefined;
  const care: CareFilter = careRaw && CARE.includes(careRaw) ? careRaw : "all";
  const sortRaw = first(query.sort) as Basis | undefined;
  // "Compare by insurer" only makes sense once an insurer is chosen.
  const sort = sortRaw && BASES.includes(sortRaw) && (sortRaw !== "payer" || payer) ? sortRaw : null;
  // Distance options need a location; without one they're ignored (not an error).
  const withinRaw = Number(first(query.within));
  const within = origin && Number.isInteger(withinRaw) && withinRaw >= 1 && withinRaw < ANY_DISTANCE ? withinRaw : null;
  const orderRaw = first(query.order) as Order | undefined;
  const order: Order = origin && orderRaw && ORDERS.includes(orderRaw) ? orderRaw : "price";
  const view: View = { payer, care, sort, within, order };

  const codeT = decodeURIComponent(codeType);
  const codeV = decodeURIComponent(code);
  // Both requests go out at once.
  const [data, payers] = await Promise.all([
    comparePrices({ code: codeV, codeType: codeT, payer, care, basis: sort, origin, within, order }),
    payersFor(codeV, codeT),
  ]);
  if (!data) notFound();

  const path = `/procedures/${codeType}/${code}`;
  const href = (over: Partial<View>) => {
    const next = { ...view, ...over };
    const qs = new URLSearchParams();
    if (next.payer) qs.set("payer", next.payer);
    if (next.care !== "all") qs.set("care", next.care);
    if (next.sort) qs.set("sort", next.sort);
    if (next.within) qs.set("within", String(next.within));
    if (next.order !== "price") qs.set("order", next.order);
    const s = qs.toString();
    return s ? `${path}?${s}` : path;
  };

  const p = data.procedure;
  const bases: Basis[] = payer ? ["payer", "cash", "negotiated", "gross"] : ["cash", "negotiated", "gross"];
  // One card per hospital. The API returns one row per care setting, so a hospital that
  // prices both outpatient and inpatient comes back twice; its card goes where its first
  // (best-ranked) row is, and the other setting is shown inside it. Cards are numbered in
  // this order and the map uses the same numbers, one pin per hospital.
  const groups = groupByHospital(data.prices);
  const pins: MapPin[] = groups.map((g) => ({ row: g.rows[0], n: g.n, price: basisValue(g.rows[0], data.basis) }));
  const isLowest = (g: Group) => data.stats.min !== null && g.rows.some((r) => basisValue(r, data.basis) === data.stats.min);
  const tiedLowest = groups.filter(isLowest).length;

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

      <section className="controls card" aria-label="Comparison options">
        <div className="control control-wide">
          <span className="control-label">Your insurance</span>
          <Picker
            label="Your insurance"
            current={payer ?? "No insurance / paying cash"}
            activeKey={payer ?? ""}
            search="Search insurers"
            options={[
              { key: "", text: "No insurance / paying cash", href: href({ payer: null, sort: null }) },
              ...payers.map((p) => ({
                key: p.payer,
                text: p.payer,
                side: `${p.n_hospitals} ${p.n_hospitals === 1 ? "hospital" : "hospitals"}`,
                href: href({ payer: p.payer, sort: null }),
              })),
            ]}
          />
        </div>
        <div className="control">
          <span className="control-label">Price to compare</span>
          <Picker
            label="Price to compare"
            current={basisLabel(data.basis, payer)}
            activeKey={data.basis}
            options={bases.map((b) => ({ key: b, text: basisLabel(b, payer), hint: basisHint(b, payer), href: href({ sort: b }) }))}
          />
        </div>
        <div className="control">
          <span className="control-label">Care setting</span>
          <Picker
            label="Care setting"
            current={CARE_LABEL[care]}
            activeKey={care}
            options={CARE.map((c) => ({ key: c, text: CARE_LABEL[c], hint: CARE_HINT[c], href: href({ care: c }) }))}
          />
        </div>

        <div className="control control-wide">
          <span className="control-label">Your location</span>
          <LocationForm key={origin ? `${origin.lat},${origin.lon}` : "none"} current={origin} />
        </div>
        {origin ? (
          <>
            <div className="control">
              <span className="control-label">Distance</span>
              <DistanceSlider
                key={within ?? "any"}
                action={path}
                value={within}
                keep={Object.fromEntries(new URLSearchParams(href({ within: null }).split("?")[1] ?? ""))}
              />
            </div>
            <div className="control">
              <span className="control-label">Sort by</span>
              <Picker
                label="Sort by"
                current={ORDER_LABEL[order]}
                activeKey={order}
                options={ORDERS.map((o) => ({ key: o, text: ORDER_LABEL[o], hint: ORDER_HINT[o], href: href({ order: o }) }))}
              />
            </div>
          </>
        ) : (
          <p className="control hint muted">Add a ZIP code to see how far each hospital is and sort by distance.</p>
        )}
      </section>

      <Highlights data={data} origin={origin} />
      <Explainer />

      <CompareView
        title={origin ? `Hospitals near ${origin.label}` : "Hospitals"}
        count={groups.length}
        list={
          <ol className="results">
            {groups.map((g) => (
              <PriceRow
                key={g.rows[0].hospital.hospital_id}
                n={g.n}
                rows={g.rows}
                data={data}
                // Every hospital tied for the lowest price gets the badge, not just the first.
                lowest={isLowest(g)}
                tied={tiedLowest > 1}
              />
            ))}
          </ol>
        }
        map={origin && pins.length > 0 ? <DistanceMap origin={origin} label={origin.label} pins={pins} /> : null}
      />

      <BeforeYouBook />
    </>
  );
}

type Group = { n: number; rows: HospitalPrice[] };

/** Rows -> one group per hospital, in the order each hospital first appears. */
function groupByHospital(rows: HospitalPrice[]): Group[] {
  const byId = new Map<string, Group>();
  for (const row of rows) {
    const g = byId.get(row.hospital.hospital_id);
    if (g) g.rows.push(row);
    else byId.set(row.hospital.hospital_id, { n: byId.size + 1, rows: [row] });
  }
  return [...byId.values()];
}

function basisValue(row: HospitalPrice, basis: Basis): number | null {
  return { cash: row.cash, negotiated: row.negotiated_median, gross: row.gross, payer: row.payer_rate }[basis];
}

/** Three summary cards (from the first prototype): the pick, the spread, the nearest. */
function Highlights({ data, origin }: { data: PriceComparison; origin: Origin | null }) {
  const { stats, basis, payer } = data;
  const what = { cash: "a cash price", negotiated: "insurer rates", gross: "a list price", payer: `a rate for ${payer}` }[
    basis
  ];
  if (!stats.n_hospitals) {
    return (
      <p className="summary">
        No hospital {data.within_mi ? `within ${data.within_mi} miles ` : ""}publishes {what} for this procedure.
      </p>
    );
  }
  const label = basis === "payer" ? basisLabel(basis, payer) : basisLabel(basis, payer).toLowerCase();
  const priced = data.prices.filter((r) => basisValue(r, basis) !== null);
  // The API ranks price + distance ("value") in SQL; here we only pick out rows it already marked.
  const best = origin ? priced.find((r) => r.value_rank === 1) : undefined;
  const cheapest = priced.filter((r) => basisValue(r, basis) === stats.min);
  const nearest = origin
    ? priced.reduce<HospitalPrice | undefined>(
        (a, r) => (a === undefined || (r.distance_mi ?? Infinity) < (a.distance_mi ?? Infinity) ? r : a),
        undefined,
      )
    : undefined;
  const spread = stats.min && stats.max ? stats.max / stats.min : null;

  return (
    <section className="highlights" aria-label="Summary">
      {best ? (
        <div className="hl-card pick">
          <span className="hl-label">
            <Icon name="tag" />
            Top for price + distance near {origin!.label}
          </span>
          <strong className="hl-name">{best.hospital.hospital_name}</strong>
          <span className="hl-sub">
            <b>{usd(basisValue(best, basis))}</b> {label} · {miles(best.distance_mi)}
          </span>
        </div>
      ) : (
        <div className="hl-card pick">
          <span className="hl-label">
            <Icon name="tag" />
            Lowest {label}
          </span>
          <strong className="hl-name">
            {cheapest[0].hospital.hospital_name}
            {cheapest.length > 1 ? ` + ${cheapest.length - 1} more` : ""}
          </strong>
          <span className="hl-sub">
            <b>{usd(stats.min)}</b>
          </span>
        </div>
      )}
      <div className="hl-card">
        <span className="hl-label">
          <Icon name="range" />
          {stats.n_hospitals} {stats.n_hospitals === 1 ? "hospital publishes" : "hospitals publish"} {what}
          {data.within_mi ? ` within ${data.within_mi} mi` : ""}
        </span>
        <strong className="hl-big">
          {usd(stats.min)} – {usd(stats.max)}
        </strong>
        <span className="hl-sub">
          median {usd(stats.median)}
          {spread && spread >= 1.1 ? ` · highest is ${spread.toFixed(1)}× the lowest` : ""}
        </span>
      </div>
      {nearest ? (
        <div className="hl-card">
          <span className="hl-label">
            <Icon name="pin" />
            Nearest
          </span>
          <strong className="hl-name">{nearest.hospital.hospital_name}</strong>
          <span className="hl-sub">
            {miles(nearest.distance_mi)} · <b>{usd(basisValue(nearest, basis))}</b>
          </span>
        </div>
      ) : (
        <div className="hl-card muted-card">
          <span className="hl-label">
            <Icon name="pin" />
            Nearest
          </span>
          <span className="hl-sub">Add your ZIP code above to see distances.</span>
        </div>
      )}
    </section>
  );
}

const BAND_TEXT = { low: "Below median", mid: "Near median", high: "Above median" } as const;

function PriceRow({
  n,
  rows,
  data,
  lowest,
  tied,
}: {
  n: number;
  rows: HospitalPrice[]; // this hospital's rows, best-ranked first (one per care setting)
  data: PriceComparison;
  lowest: boolean;
  tied: boolean;
}) {
  const [row, ...alsoRows] = rows;
  const main = basisValue(row, data.basis);
  const h = row.hospital;
  const max = data.stats.max;
  // Cash vs your insurer, when both are known here (idea from the first prototype).
  const cashVsPayer =
    data.payer && row.cash !== null && row.payer_rate !== null && row.cash !== row.payer_rate
      ? row.cash < row.payer_rate
        ? `Cash is ${usd(row.payer_rate - row.cash)} less than the ${data.payer} rate here.`
        : `The ${data.payer} rate is ${usd(row.cash - row.payer_rate)} less than cash here.`
      : null;

  // The other figures this hospital publishes; the ones it doesn't are listed together on one
  // line ("Not published here: cash, list price") instead of a dash each.
  const others: { label: string; short: string; value: number | null; extra?: string }[] = [];
  if (data.payer && data.basis !== "payer") {
    others.push({ label: `${data.payer} rate`, short: `${data.payer} rate`, value: row.payer_rate });
  }
  if (data.basis !== "cash") others.push({ label: "Cash", short: "cash price", value: row.cash });
  if (data.basis !== "negotiated") {
    const range =
      row.negotiated_min !== null && row.negotiated_max !== null && row.negotiated_min !== row.negotiated_max
        ? `; range ${usd(row.negotiated_min)}–${usd(row.negotiated_max)}`
        : "";
    others.push({ label: "All insurers", short: "insurer rates", value: row.negotiated_median, extra: `middle${range}` });
  }
  if (data.basis !== "gross") others.push({ label: "List", short: "list price", value: row.gross });
  const missing = others.filter((o) => o.value === null).map((o) => o.short);

  return (
    <li id={`row-${n}`} className={`result card${lowest ? " best" : ""}`}>
      <div className="r-main">
        <div className="r-info">
          <div className="r-title">
            {data.origin && <span className="r-num">{n}</span>}
            <h3>{h.hospital_name}</h3>
            {lowest && <span className="badge">{tied ? "Tied for lowest" : "Lowest"}</span>}
          </div>
          <div className="r-meta">
            {h.system_name}
            {row.distance_mi !== null && (
              <>
                {" · "}
                <b>{miles(row.distance_mi)}</b> <span className="r-hint">straight line</span>
              </>
            )}
          </div>
          {h.address && (
            <div className="r-address">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" />
                <circle cx="8" cy="6.5" r="1.8" />
              </svg>
              {h.address}
            </div>
          )}
          <dl className="r-other">
            {others
              .filter((o) => o.value !== null)
              .map((o) => (
                <Other key={o.label} label={o.label} value={o.value} extra={o.extra} />
              ))}
          </dl>
          {missing.length > 0 && <p className="r-missing">Not published here: {missing.join(", ")}</p>}
          {/* The same hospital's price in its other care setting, when it publishes one. */}
          {alsoRows.map((r) => {
            const v = basisValue(r, data.basis);
            return v === null ? null : (
              <p key={r.setting} className="r-also">
                {SETTING_LABEL[r.setting]}: <b>{v === main ? "same price" : usd(v)}</b>
              </p>
            );
          })}
          {cashVsPayer && <p className="r-note">{cashVsPayer}</p>}
        </div>
        <div className="r-price">
          {main === null ? (
            <span className="amt none">Not published</span>
          ) : (
            <span className={`amt ${row.price_band ?? ""}`}>{usd(main)}</span>
          )}
          <small className="r-setting">{SETTING_LABEL[row.setting]}</small>
          <small>
            {basisLabel(data.basis, data.payer)}
            {data.basis === "payer" && row.payer_plans && row.payer_plans > 1
              ? `, middle of ${row.payer_plans} plans`
              : ""}
            {data.basis === "negotiated" && row.negotiated_median !== null ? ", middle of all insurers" : ""}
          </small>
        </div>
      </div>
      {main !== null && max ? (
        // Bars share one scale, so lengths compare across hospitals; the tick is the median.
        <div className="bar-row">
          <div className={`bar ${row.price_band ?? ""}`} aria-hidden="true">
            <i style={{ width: `${(100 * main) / max}%` }} />
            {data.stats.median !== null && (
              <b style={{ left: `${(100 * data.stats.median) / max}%` }}>
                <span>median</span>
              </b>
            )}
          </div>
          {/* Said in words too, so the meaning doesn't depend on colour. */}
          {row.price_band && <span className={`band-text ${row.price_band}`}>{BAND_TEXT[row.price_band]}</span>}
        </div>
      ) : null}
      <div className="r-actions">
        <a href={mapsUrl("dir", h)} target="_blank" rel="noopener noreferrer">
          Directions ↗
        </a>
        <a href={mapsUrl("search", h)} target="_blank" rel="noopener noreferrer">
          Phone, hours &amp; website ↗
        </a>
        <span className="r-source">
          {/* The hospital's own date, from inside its file, not when we downloaded it. */}
          Hospital&apos;s price file{fileDate(h.file_last_updated) ? `, dated ${fileDate(h.file_last_updated)}` : ""} ·{" "}
          <a href={h.mrf_url} target="_blank" rel="noopener noreferrer" title="Opens or downloads a large data file">
            source ↗
          </a>
        </span>
      </div>
    </li>
  );
}

/** Google Maps links (no API key needed). The place ID, when we have one, pins the exact
 *  listing; otherwise Google searches by name and address. Your location is never included:
 *  for directions, Google Maps asks for the starting point itself. */
function mapsUrl(kind: "dir" | "search", h: HospitalPrice["hospital"]): string {
  const q = [h.hospital_name, h.address ?? "GA"].join(", ");
  const qs = new URLSearchParams({ api: "1" });
  if (kind === "dir") {
    qs.set("destination", q);
    if (h.google_place_id) qs.set("destination_place_id", h.google_place_id);
  } else {
    qs.set("query", q);
    if (h.google_place_id) qs.set("query_place_id", h.google_place_id);
  }
  return `https://www.google.com/maps/${kind}/?${qs}`;
}

function Other({ label, value, extra }: { label: string; value: number | null; extra?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {usd(value)}
        {extra ? <span className="muted"> ({extra})</span> : null}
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
          depends on your plan (deductible, coinsurance). “All insurers” shows the middle rate across every insurer
          the hospital lists, with the lowest and highest in brackets. An insurer with several plans (e.g. HMO and
          PPO) shows the middle of its plans.
        </li>
        <li>
          <strong>List price</strong>: the hospital&apos;s full, undiscounted charge. Few people pay it.
        </li>
        <li>
          <strong>Not published</strong>: the hospital&apos;s price file has no figure of that kind for this
          procedure. It is not $0, and it is left out of every comparison.
        </li>
        <li>
          <strong>Source</strong>: every price comes from the file each hospital must publish by law. The date is
          the one the hospital put in its file.
        </li>
        <li>
          <strong>Setting</strong>: some hospitals price a procedure differently as an outpatient visit or during a
          hospital stay, so the same hospital can appear twice.
        </li>
        <li>
          <strong>Colours and bars</strong>: green prices are at least 15% below the median of the hospitals shown,
          red at least 15% above. Bars share one scale; the tick marks the median.
        </li>
        <li>
          <strong>Distance</strong> is a straight line from your ZIP code&apos;s centre (or your location), not
          driving distance. <strong>Price + distance</strong> ranks hospitals 65% on price and 35% on distance.
          It says nothing about quality.
        </li>
      </ul>
    </details>
  );
}

function BeforeYouBook() {
  return (
    <section className="next-steps" aria-label="Before you book">
      <svg className="next-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="11" />
        <path d="M12 11v6M12 7.5v.01" />
      </svg>
      <div>
        <h2>Before you book</h2>
        <p>
          These are prices hospitals publish, not a quote for your bill. Doctors&apos; fees (for example, the
          radiologist who reads a scan) are usually billed separately. Ask the hospital to confirm the price and what
          it includes.
        </p>
        <details>
          <summary>What to ask, and your rights</summary>
          <ul>
            <li>
              <strong>Paying yourself?</strong> When you schedule, ask the hospital for a <em>Good Faith Estimate</em>.
              It&apos;s your right under the federal No Surprises Act, and if the final bill is $400 or more above the
              estimate, you can dispute it.{" "}
              <a href="https://www.cms.gov/nosurprises" target="_blank" rel="noopener noreferrer">
                Learn more at CMS.gov ↗
              </a>
            </li>
            <li>
              <strong>Using insurance?</strong> Call the number on your insurance card to check the hospital is in
              your network and what you&apos;ll owe after your deductible and coinsurance.
            </li>
            <li>
              <strong>To book</strong>, call the hospital or use its website: “Phone, hours &amp; website” on each
              hospital opens its Google Maps listing.
            </li>
          </ul>
        </details>
      </div>
    </section>
  );
}
