import Link from "next/link";
import Logo from "./Logo";

export default function Nav() {
  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link href="/" className="brand">
          <Logo />
          <span>
            Hospital<strong>Buddy</strong>
          </span>
        </Link>
      </div>
    </header>
  );
}
