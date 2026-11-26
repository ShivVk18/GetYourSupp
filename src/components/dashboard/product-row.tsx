import Image from "next/image";
import Link from "next/link";
import { StarIcon } from "lucide-react";
import { SOURCES } from "@/lib/categories";
import { bestUnit, count, inr, shortName } from "@/lib/format";
import type { LineSize, ProductLine } from "@/lib/types";
import { CertBadges } from "@/components/cert-badges";

export type ApiLine = Omit<ProductLine, "updatedAt" | "highlights" | "sizes"> & {
  sizes: Omit<LineSize, "variants">[];
};

export const ROW_GRID = "md:grid-cols-[56px_minmax(0,1fr)_7.5rem_9rem_8rem_3.5rem]";

/** One product, every size summarised. The whole row opens its page. */
export function ProductRow({ l }: { l: ApiLine }) {
  const unit = bestUnit(l);
  const liveSizes = l.sizes.filter((s) => s.inStock);
  const cheapest = (liveSizes.length ? liveSizes : l.sizes).reduce((a, b) => (b.bestPrice < a.bestPrice ? b : a));

  return (
    <li className="border-b border-rule">
      <Link
        href={`/product/${l._id}`}
        className={`grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 gap-y-2 px-4 py-4 no-underline transition-colors duration-150 hover:bg-secondary/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-focus)] active:bg-secondary md:items-center ${ROW_GRID}`}
      >
        <div className="relative row-span-4 size-14 overflow-hidden rounded-md bg-stock shadow-[var(--edge-stock)] md:row-span-1">
          {l.image && <Image src={l.image} alt="" fill sizes="56px" className="object-contain p-1" />}
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{l.brand}</p>
          <p className="truncate font-medium">{shortName(l.name)}</p>
          <p className="truncate text-sm text-muted-foreground">
            {l.sizes.length === 1 ? l.sizes[0].size : `${l.sizes.length} sizes, ${l.sizes[0].size} to ${l.sizes.at(-1)!.size}`}
            {l.flavourCount > 1 ? `, ${l.flavourCount} flavours` : ""}
            {l.proteinPct ? `, ${l.proteinPct}% protein` : ""}
          </p>
          {l.certifications.length > 0 && <CertBadges certs={l.certifications} max={3} className="mt-1.5" />}
          {!l.inStock && <p className="mt-1 text-xs text-destructive">Out of stock on both stores</p>}
        </div>

        <div className="flex items-center gap-1.5 text-sm">
          {l.rating ? (
            <>
              <StarIcon aria-hidden className="size-3.5 fill-current" />
              <span className="fig">{l.rating.toFixed(1)}</span>
              <span className="fig text-muted-foreground">({count(l.reviews)})</span>
            </>
          ) : (
            <span className="text-muted-foreground">No ratings</span>
          )}
        </div>

        <div className="text-sm">
          {unit && (
            <p className="fig">
              {unit.value}
              <span className="text-muted-foreground">{unit.unit}</span>
            </p>
          )}
        </div>

        <div className="text-sm">
          <p className="fig">from {inr(cheapest.bestPrice)}</p>
          <p className="text-xs text-muted-foreground">
            {cheapest.size} at {SOURCES[cheapest.bestSource].label}
          </p>
        </div>

        <div className="flex items-center gap-2 md:justify-end" title="Value score out of 100">
          <span className="text-sm text-muted-foreground md:hidden">Value score</span>
          <span className="fig text-lg">{l.valueScore}</span>
        </div>
      </Link>
    </li>
  );
}
