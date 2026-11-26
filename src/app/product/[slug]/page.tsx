import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronRightIcon, LeafIcon, StarIcon } from "lucide-react";
import { AppBar } from "@/components/app-bar";
import { CertBadges } from "@/components/cert-badges";
import { SizeTable } from "@/components/product/size-table";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES, SOURCES } from "@/lib/categories";
import { bestUnit, count, inr, shortName } from "@/lib/format";
import { getLine } from "@/lib/queries";

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <>
      <AppBar />
      <Suspense fallback={<ProductSkeleton />}>
        <ProductView params={params} />
      </Suspense>
    </>
  );
}

async function ProductView({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const data = await getLine(slug);
  if (!data) notFound();
  const { line: l, alternatives } = data;
  const cat = CATEGORIES.find((c) => c.slug === l.category);
  const live = l.sizes.filter((s) => s.inStock);
  const cheapest = (live.length ? live : l.sizes).reduce((a, b) => (b.bestPrice < a.bestPrice ? b : a));
  const unit = bestUnit(l);

  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-24 sm:px-6">
      <nav aria-label="Breadcrumb" className="py-5 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/dashboard" className="no-underline hover:text-foreground hover:underline">
              Dashboard
            </Link>
          </li>
          <ChevronRightIcon aria-hidden className="size-3.5" />
          <li>
            <Link href={`/dashboard?category=${l.category}`} className="no-underline hover:text-foreground hover:underline">
              {cat?.label ?? l.subCategory}
            </Link>
          </li>
          <ChevronRightIcon aria-hidden className="size-3.5" />
          <li aria-current="page" className="text-foreground">
            {shortName(l.name)}
          </li>
        </ol>
      </nav>

      {/* header */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="desk grid aspect-square place-items-center rounded-[var(--radius-card)] p-8">
          <div className="stock relative aspect-square w-full max-w-[380px] overflow-hidden">
            {l.image && (
              <Image src={l.image.replace("_c_m.", "_c_l.")} alt={l.name} fill sizes="(min-width: 768px) 380px, 80vw" className="object-contain p-6" priority />
            )}
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-sm text-muted-foreground">{l.brand}</p>
          <h1 className="mt-1 text-[length:var(--text-display-s)]">{shortName(l.name)}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {l.rating ? (
              <span className="flex items-center gap-1.5">
                <StarIcon aria-hidden className="size-4 fill-current" />
                <span className="fig">{l.rating.toFixed(1)}</span>
                <span className="text-muted-foreground">from {count(l.reviews)} reviews</span>
              </span>
            ) : (
              <span className="text-muted-foreground">No ratings yet</span>
            )}
            {l.proteinPct && <span>{l.proteinPct}% protein per serving</span>}
            {l.veg && (
              <span className="flex items-center gap-1">
                <LeafIcon aria-hidden className="size-4" /> Vegetarian
              </span>
            )}
          </div>

          <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
            <Stat label="Cheapest pack" value={inr(cheapest.bestPrice)} note={`${cheapest.size} at ${SOURCES[cheapest.bestSource].label}`} />
            {unit && <Stat label="Best unit price" value={unit.value} note={unit.unit.replace(/^\//, "per ").trim()} />}
            <Stat label="Value score" value={String(l.valueScore)} note={`out of 100, within ${cat?.label ?? "its shelf"}`} />
          </div>

          {l.certifications.length > 0 && <CertBadges certs={l.certifications} className="mt-6" />}
          {!l.inStock && <p className="mt-4 text-sm text-destructive">Out of stock on both stores right now.</p>}
        </div>
      </section>

      {/* every size */}
      <section className="mt-16" aria-labelledby="sizes">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="sizes" className="text-2xl">
            {l.sizes.length} {l.sizes.length === 1 ? "size" : "sizes"} across {l.sources.length}{" "}
            {l.sources.length === 1 ? "store" : "stores"}
          </h2>
          <p className="text-sm text-muted-foreground">Open a size to see every flavour.</p>
        </div>
        <SizeTable line={l} />
      </section>

      {/* certifications */}
      {l.certifications.length > 0 && (
        <section className="mt-16" aria-labelledby="certs">
          <h2 id="certs" className="text-2xl">
            Testing and certification
          </h2>
          <p className="mt-2 max-w-[60ch] text-sm text-muted-foreground">
            As claimed by {l.brand} on its store listing. Get Your Protein has not checked these with the certifiers.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {l.certifications.map((c) => (
              <li key={c.id} className="stock p-5">
                <h3 className="text-lg">{c.label}</h3>
                <p className="text-sm text-muted-foreground">{c.body}</p>
                <blockquote className="mt-3 border-l-2 border-rule pl-3 text-sm">{c.evidence}</blockquote>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* the brand's highlights */}
      {l.highlights.length > 0 && (
        <section className="mt-16 max-w-[72ch]" aria-labelledby="about">
          <h2 id="about" className="text-2xl">
            What {l.brand} says
          </h2>
          <ul className="mt-4 grid gap-3 text-sm leading-relaxed">
            {l.highlights.map((h, i) => {
              const [lead, ...rest] = h.split(/:\s+/);
              return (
                <li key={i}>
                  {rest.length ? (
                    <>
                      <span className="font-medium">{lead}.</span> {rest.join(": ")}
                    </>
                  ) : (
                    h
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* alternatives */}
      {alternatives.length > 0 && (
        <section className="mt-16" aria-labelledby="alts">
          <h2 id="alts" className="text-2xl">
            Also on the {cat?.label ?? ""} shelf
          </h2>
          <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {alternatives.map((a) => {
              const u = bestUnit(a);
              return (
                <li key={a._id}>
                  <Link
                    href={`/product/${a._id}`}
                    className="stock flex h-full flex-col p-4 no-underline motion-safe:transition-transform motion-safe:duration-200 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:translate-y-px"
                  >
                    <div className="relative mx-auto size-24">
                      {a.image && <Image src={a.image} alt="" fill sizes="96px" className="object-contain" />}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{a.brand}</p>
                    <p className="font-medium leading-snug">{shortName(a.name)}</p>
                    <p className="fig mt-auto pt-2 text-sm">
                      from {inr(a.minPrice)}
                      {u && (
                        <span className="text-muted-foreground">
                          , {u.value}
                          {u.unit}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">Value score {a.valueScore}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="stock p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="fig mt-1 text-2xl">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-14 sm:px-6">
      <div className="grid gap-12 md:grid-cols-[5fr_7fr]">
        <Skeleton className="aspect-square" />
        <div className="grid content-center gap-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-24" />
        </div>
      </div>
    </main>
  );
}
