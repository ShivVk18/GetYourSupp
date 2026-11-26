"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** A banner over a bar that retracts while you scroll down and returns when you scroll up. */
export function SiteNav() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 120 && y > last.current);
      last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 border-b border-rule bg-background transition-transform duration-200 ease-out data-[hidden=true]:-translate-y-full"
      data-hidden={hidden}
    >
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Link href="/" className="whitespace-nowrap text-lg font-semibold tracking-tight no-underline">
          Get Your Protein
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6 text-sm">
          <Link href="/#score" className="hidden text-muted-foreground no-underline hover:text-foreground sm:inline">
            How we score
          </Link>
          <Link href="/#shelves" className="hidden text-muted-foreground no-underline hover:text-foreground sm:inline">
            Shelves
          </Link>
          <Link href="/dashboard" className="btn btn--card">
            Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}
