import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import Icon, { type IconName } from "@/components/Icon";
import ProcedureList, { procedureHref } from "@/components/ProcedureList";
import { searchProcedures, shoppableProcedures, type Procedure } from "@/lib/api";

// Home: search first, then a few popular procedures, then every category of the CMS
// "shoppable services". Picking a category (/?category=Imaging) lists its procedures right
// here, so the full catalogue no longer fills the first screen.

// Popular starting points: real procedures we have prices for, with everyday names.
const POPULAR: { code: string; title: string; sub: string; icon: IconName }[] = [
  { code: "70553", title: "Brain MRI", sub: "With and without contrast", icon: "scan" },
  { code: "70450", title: "Head CT scan", sub: "Without contrast", icon: "scan" },
  { code: "85025", title: "Blood count (CBC)", sub: "Common blood test", icon: "tube" },
  { code: "93000", title: "ECG / EKG", sub: "Heart rhythm test", icon: "heart" },
];

// "Try:" shortcuts under the search box; each runs that search.
const TRY = ["MRI", "colonoscopy", "mammogram"];

export default function Home(props: PageProps<"/">) {
  return (
    <>
      <section className="intro">
        <h1>
          Know the price <span className="hl">before you go</span>
        </h1>
        <p className="lead">
          Compare what hospitals near you charge for the same procedure, from the price lists they are required to
          publish.
        </p>
      </section>
      {/* The search box and results depend on the URL (?q=, ?category=), known only per request. */}
      <Suspense fallback={<SearchBox q="" />}>
        <HomeBody searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

function SearchBox({ q }: { q: string }) {
  // A plain GET form: submitting goes to /?q=..., so results have a shareable URL.
  return (
    <div className="search-wrap">
      <Form action="/" className="search">
        <Icon name="search" className="search-icon" />
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search a procedure or code, e.g. MRI back, colonoscopy, 80053"
          aria-label="Search procedures"
          maxLength={100}
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </Form>
      <p className="search-try">
        Try:{" "}
        {TRY.map((t, i) => (
          <span key={t}>
            {i > 0 && " · "}
            <Link href={`/?q=${encodeURIComponent(t)}`}>{t}</Link>
          </span>
        ))}
      </p>
    </div>
  );
}

function first(v: string | string[] | undefined): string {
  return ((Array.isArray(v) ? v[0] : v) ?? "").trim();
}

async function HomeBody({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const query = await searchParams;
  const q = first(query.q);

  if (q) {
    const results = await searchProcedures(q);
    return (
      <>
        <SearchBox q={q} />
        <h2 className="section-title">
          {results.length
            ? `${results.length} result${results.length === 1 ? "" : "s"} for “${q}”`
            : `No match for “${q}”`}
        </h2>
        {results.length ? (
          <ProcedureList procedures={results} />
        ) : (
          <p className="muted">
            Try fewer or different words (hospitals often abbreviate, e.g. “lumb” for lumbar), or a billing code.
            Searching in everyday language is coming soon.
          </p>
        )}
      </>
    );
  }

  const procedures = await shoppableProcedures();
  const groups = new Map<string, Procedure[]>();
  for (const p of procedures) {
    const key = p.category ?? "Other";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const category = first(query.category);
  const picked = category ? groups.get(category) : undefined;

  return (
    <>
      <SearchBox q="" />

      <h2 className="section-title">Popular procedures</h2>
      <ul className="popular">
        {POPULAR.map((p) => (
          <li key={p.code}>
            <Link href={procedureHref({ code: p.code, code_type: "CPT" })} className="popular-card card">
              <Icon name={p.icon} className="popular-icon" />
              <span className="popular-title">{p.title}</span>
              <span className="popular-sub">
                {p.sub} · CPT {p.code}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="section-title" id="categories">
        Browse by category
      </h2>
      <nav className="cat-grid" aria-label="Categories">
        {[...groups].map(([name, items]) => (
          <Link
            key={name}
            href={name === category ? "/#categories" : `/?category=${encodeURIComponent(name)}#categories`}
            scroll={false}
            className="cat-tile"
            aria-current={name === category ? "true" : undefined}
          >
            <span>{name}</span>
            <span className="cat-count">{items.length}</span>
          </Link>
        ))}
      </nav>
      {picked ? (
        <section className="category" aria-label={category}>
          <h3>
            {category} <span className="muted">({picked.length})</span>
          </h3>
          <ProcedureList procedures={picked} />
        </section>
      ) : category ? (
        <p className="muted">No category called “{category}”.</p>
      ) : null}

      <section className="trust" aria-label="About these prices">
        <div>
          <Icon name="shield" />
          <p>
            <strong>Published hospital prices</strong>
            From the price files hospitals must publish by law. No ads, no accounts.
          </p>
        </div>
        <div>
          <Icon name="info" />
          <p>
            <strong>Explained in plain words</strong>
            Cash price, insurer rates and list price, side by side.
          </p>
        </div>
        <div>
          <Icon name="pin" />
          <p>
            <strong>Near you</strong>
            Add a ZIP code to see distances and a map.
          </p>
        </div>
      </section>

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title" className="section-title">
          How it works
        </h2>
        <ol>
          <li>
            <strong>Search for a procedure</strong>
            By name or billing code, or pick one above.
          </li>
          <li>
            <strong>Add your location and insurance</strong>
            Your ZIP code for distances; your insurer for its negotiated rates.
          </li>
          <li>
            <strong>Compare, then call the hospital</strong>
            Confirm the price and what it includes before you book.
          </li>
        </ol>
      </section>

      <section className="next-steps" aria-label="Understanding these prices">
        <Icon name="info" className="next-icon-line" />
        <div>
          <h2>Understanding these prices</h2>
          <p>
            These are prices hospitals publish, not a quote for your bill. Doctors&apos; fees are usually billed
            separately, and what you pay with insurance depends on your plan.
          </p>
        </div>
      </section>
    </>
  );
}
