import Form from "next/form";
import { Suspense } from "react";
import ProcedureList from "@/components/ProcedureList";
import { searchProcedures, shoppableProcedures, type Procedure } from "@/lib/api";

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
      {/* The search box and results depend on the URL (?q=), which is only known per request. */}
      <Suspense fallback={<SearchBox q="" />}>
        <SearchResults searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

function SearchBox({ q }: { q: string }) {
  // A plain GET form: submitting goes to /?q=..., so results have a shareable URL.
  return (
    <Form action="/" className="search">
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
  );
}

async function SearchResults({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  if (!q) {
    return (
      <>
        <SearchBox q="" />
        <Browse procedures={await shoppableProcedures()} />
      </>
    );
  }

  const results = await searchProcedures(q);
  return (
    <>
      <SearchBox q={q} />
      <h2 className="section-title">
        {results.length ? `${results.length} result${results.length === 1 ? "" : "s"} for “${q}”` : `No match for “${q}”`}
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

function Browse({ procedures }: { procedures: Procedure[] }) {
  // Group the CMS shoppable services by category, keeping the API's order inside each group.
  const groups = new Map<string, Procedure[]>();
  for (const p of procedures) {
    const key = p.category ?? "Other";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return (
    <>
      <h2 className="section-title">Common services</h2>
      {[...groups].map(([category, items]) => (
        <section key={category} className="category">
          <h3>{category}</h3>
          <ProcedureList procedures={items} />
        </section>
      ))}
    </>
  );
}
