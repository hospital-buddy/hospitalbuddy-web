import Link from "next/link";

export default function NotFound() {
  return (
    <section className="message">
      <h1>No prices for this procedure</h1>
      <p className="muted">We don&apos;t have hospital prices for this code yet.</p>
      <Link href="/" className="btn btn-primary">
        Search procedures
      </Link>
    </section>
  );
}
