import Link from "next/link";

/** Top bar for app screens that aren't the dashboard itself. */
export function AppBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-background">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="whitespace-nowrap font-semibold tracking-tight no-underline">
          Get Your Protein
        </Link>
        <Link
          href="/dashboard"
          className="ml-auto inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm font-medium no-underline transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:translate-y-px"
        >
          All products
        </Link>
      </div>
    </header>
  );
}
