"use client";

import { useState } from "react";
import { SOURCES } from "@/lib/categories";
import { inr, shortName } from "@/lib/format";

/** The two stores that share SKU codes, so every row is an exact like-for-like. */
type Store = "muscleblaze" | "healthkart";
const STORES: Store[] = ["muscleblaze", "healthkart"];

export interface SwitcherRow {
  sku: string;
  name: string;
  size: string | null;
  prices: Record<Store, number>;
}

/** The same list, as each store prices it. The groove picks the store. */
export function StoreSwitcher({ rows }: { rows: SwitcherRow[] }) {
  const [store, setStore] = useState<Store>("muscleblaze");
  const other: Store = store === "muscleblaze" ? "healthkart" : "muscleblaze";

  return (
    <div className="stock p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Prices as listed on</p>
        <div className="groove" role="group" aria-label="Store">
          {STORES.map((s) => (
            <button key={s} type="button" aria-pressed={store === s} onClick={() => setStore(s)}>
              {SOURCES[s].label}
            </button>
          ))}
        </div>
      </div>
      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="pb-2 font-medium">Product</th>
            <th className="pb-2 text-right font-medium">Price</th>
            <th className="hidden pb-2 text-right font-medium sm:table-cell">Against {SOURCES[other].label}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const diff = r.prices[store] - r.prices[other];
            return (
              <tr key={r.sku} className="border-t border-rule">
                <td className="py-3 pr-4">
                  {shortName(r.name)}
                  <span className="block text-muted-foreground">{r.size}</span>
                </td>
                <td className="fig py-3 text-right text-base">{inr(r.prices[store])}</td>
                <td
                  className="fig hidden py-3 text-right sm:table-cell data-[cheaper=true]:text-signal"
                  data-cheaper={diff < 0}
                >
                  {diff === 0 ? "same" : diff < 0 ? `${inr(-diff)} less` : `${inr(diff)} more`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
