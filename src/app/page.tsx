import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteNav } from "@/components/site-nav";
import { PriceSlips, PriceSlipsSkeleton } from "@/components/landing/price-slips";
import { StoreSwitcher } from "@/components/landing/store-switcher";
import { CATEGORIES, SOURCES } from "@/lib/categories";
import { count, inr, inrUnit, shortName, timeAgo } from "@/lib/format";
import {
  categorySummaries,
  differingPrices,
  featuredComparison,
  storeStats,
  topValue,
} from "@/lib/queries";

export default function Home() {
  return (
    <>
      <SiteNav />
      <main className="flex-1">
        {/* Hero: Stage. Text on five columns, the price slips on seven. */}
        <section className="container-page grid grid-cols-[minmax(0,1fr)] min-h-[calc(100svh-4rem)] items-center gap-x-24 gap-y-10 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h1 className="max-w-[12ch] text-[length:var(--text-display)]">Pay less for the same tub.</h1>
            <p className="mt-6 max-w-[38ch] text-[length:var(--text-lead)] leading-snug text-muted-foreground">
              We compare 16 brands across MuscleBlaze, HealthKart and Tata 1mg.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/dashboard" className="btn btn--ink">
                Find the cheapest protein
              </Link>
              <Link href="#score" className="btn btn--card">
                How we score
              </Link>
            </div>
          </div>
          <Suspense fallback={<PriceSlipsSkeleton />}>
            <HeroSlips />
          </Suspense>
        </section>

        <Suspense fallback={null}>
          <Switcher />
        </Suspense>

        <Suspense fallback={null}>
          <Score />
        </Suspense>

        <Suspense fallback={null}>
          <Shelves />
        </Suspense>

        <Suspense fallback={null}>
          <WhereToBuy />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    return null;
  }
}

async function HeroSlips() {
  await connection();
  const p = await safe(featuredComparison);
  if (!p) {
    return (
      <div className="desk grid min-h-[520px] place-items-center rounded-[var(--radius-card)] p-10">
        <div className="stock max-w-sm p-7">
          <h3 className="text-lg">No prices yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Start MongoDB, then run <code className="fig">npm run scrape</code> to fetch today&rsquo;s prices.
          </p>
        </div>
      </div>
    );
  }
  return <PriceSlips product={p} />;
}

async function Switcher() {
  await connection();
  const rows = await safe(() => differingPrices(4));
  if (!rows?.length) return null;
  return (
    <section className="container-page grid grid-cols-[minmax(0,1fr)] gap-x-24 gap-y-10 py-[var(--section-gap-s)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <h2 className="text-[length:var(--text-section)]">One product, two price tags.</h2>
        <p className="mt-5 max-w-[40ch] text-[length:var(--text-lead)] text-muted-foreground">
          Same SKU, different price. Flip between stores.
        </p>
      </div>
      <StoreSwitcher
        rows={rows.map((p) => ({
          sku: p._id,
          name: p.baseName,
          size: p.size,
          prices: {
            muscleblaze: p.offers.find((o) => o.source === "muscleblaze")!.price,
            healthkart: p.offers.find((o) => o.source === "healthkart")!.price,
          },
        }))}
      />
    </section>
  );
}

async function Score() {
  await connection();
  const p = await safe(() => topValue("protein"));
  return (
    <section id="score" className="border-t border-rule bg-secondary">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-x-24 gap-y-10 py-[var(--section-gap-s)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 className="text-[length:var(--text-section)]">Cheap and well rated, in one number.</h2>
          <p className="mt-5 max-w-[42ch] text-[length:var(--text-lead)] text-muted-foreground">
            Every product gets a value score out of 100, worked out within its own shelf.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="stock p-6">
            <p className="fig text-4xl">50</p>
            <h3 className="mt-3 text-lg">for price</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Its price per kg or per tablet, ranked against its shelf.
            </p>
          </div>
          <div className="stock p-6">
            <p className="fig text-4xl">50</p>
            <h3 className="mt-3 text-lg">for rating</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Stars, weighted by how many people left them.
            </p>
          </div>
          {p && (
            <div className="stock p-6 sm:col-span-2">
              <p className="text-sm text-muted-foreground">Top of the protein shelf right now</p>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <h3 className="text-xl">
                  {shortName(p.baseName)}, {p.size}
                </h3>
                <p className="fig text-3xl">{p.valueScore}</p>
              </div>
              <p className="fig mt-3 text-sm text-muted-foreground">
                {inr(p.bestPrice)} at {SOURCES[p.bestSource].label}, {inrUnit(p.pricePerKg ?? 0)}/kg, {p.rating ?? "unrated"} stars from {count(p.reviews)} reviews
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

async function Shelves() {
  await connection();
  const cats = await safe(categorySummaries);
  if (!cats) return null;
  return (
    <section id="shelves" className="container-page py-[var(--section-gap-s)]">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="text-[length:var(--text-section)]">Pick a shelf.</h2>
        <p className="max-w-[36ch] text-muted-foreground">The best-value pick on each, in stock today.</p>
      </div>
      <ul className="mt-12 border-t border-foreground/80">
        {cats.map((c) => (
          <li key={c.slug} className="border-b border-rule">
            <Link
              href={`/dashboard?category=${c.slug}`}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 py-5 no-underline transition-colors duration-150 hover:bg-secondary sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:px-2"
            >
              <span className="text-lg font-medium">{c.label}</span>
              <span className="order-3 col-span-2 truncate text-sm text-muted-foreground sm:order-none sm:col-span-1">
                {c.best ? `${c.best.name}` : "Nothing in stock"}
              </span>
              <span className="fig text-right">
                {c.best ? `${inrUnit(c.best.unitPrice)}${c.best.perKg ? "/kg" : " each"}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function WhereToBuy() {
  await connection();
  const s = await safe(storeStats);
  if (!s || !s.matched) return null;
  const hkWins = s.healthkartCheaper >= s.muscleblazeCheaper;
  const winner = hkWins ? SOURCES.healthkart.label : SOURCES.muscleblaze.label;
  return (
    <section className="board">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-x-24 gap-y-12 py-[var(--section-gap-s)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <h2 className="text-[length:var(--text-section)]">So, which site?</h2>
          <p className="fig mt-8 text-[clamp(5rem,12vw,10rem)] leading-[0.85] tracking-[-0.05em]">
            {count(s.same)}
            <span className="ml-3 text-[length:var(--text-title)] tracking-normal text-board-type/70">
              of {count(s.matched)} same price on MuscleBlaze and HealthKart
            </span>
          </p>
          <p className="mt-8 max-w-[48ch] text-[length:var(--text-lead)] text-board-type/80">
            Same product codes, so like for like. When they differ, {winner} is cheaper more often: {count(Math.max(s.healthkartCheaper, s.muscleblazeCheaper))} times
            against {count(Math.min(s.healthkartCheaper, s.muscleblazeCheaper))}, by up to {inr(s.biggestSaving)}.
          </p>
        </div>
        <div className="stock p-7">
          <h3 className="text-xl">Every product, every store</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {count(s.products)} packs, Tata 1mg included. Updated {timeAgo(s.lastUpdated)}.
          </p>
          <Link href="/dashboard" className="btn btn--ink mt-6 w-full">
            Open the dashboard
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-rule">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-10 py-16 sm:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div>
          <p className="text-lg font-semibold tracking-tight">Get Your Protein</p>
          <p className="mt-2 max-w-[34ch] text-sm text-muted-foreground">
            Prices are read from the stores&rsquo; own listings and change often. Confirm on the store before paying.
          </p>
        </div>
        <FooterCol
          title="Shelves"
          links={CATEGORIES.slice(0, 4).map((c) => ({ href: `/dashboard?category=${c.slug}`, label: c.label }))}
        />
        <FooterCol
          title="Stores"
          links={Object.values(SOURCES).map((s) => ({ href: s.origin, label: s.label }))}
        />
        <FooterCol
          title="This site"
          links={[
            { href: "/dashboard", label: "Dashboard" },
            { href: "/#score", label: "How we score" },
            { href: "/api/products", label: "JSON API" },
          ]}
        />
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{title}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="no-underline hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
