import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({
  current,
  trailing,
}: {
  current?: "vaults" | "positions" | "demo";
  trailing?: ReactNode;
}) {
  return (
    <header className="nav">
      <div className="nav-inner">
        <Link className="wordmark" href="/">
          <span className="mark-sq" aria-hidden="true" />
          My private yield
        </Link>
        <div className="nav-links">
          <Link
            className={current === "vaults" ? "nav-link current" : "nav-link"}
            href="/"
          >
            Vaults
          </Link>
          <Link
            className={
              current === "positions" ? "nav-link current" : "nav-link"
            }
            href="/positions"
          >
            My positions
          </Link>
          <Link
            className={current === "demo" ? "nav-link current" : "nav-link"}
            href="/demo"
          >
            Demo
          </Link>
          {trailing}
        </div>
      </div>
    </header>
  );
}
