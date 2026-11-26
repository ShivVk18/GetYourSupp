import { ShieldCheckIcon } from "lucide-react";
import type { Certification } from "@/lib/types";

/** Compact certification labels. The brand's claims, not our verification. */
export function CertBadges({
  certs,
  max = certs.length,
  className = "",
}: {
  certs: Pick<Certification, "id" | "label">[];
  max?: number;
  className?: string;
}) {
  const shown = certs.slice(0, max);
  const more = certs.length - shown.length;
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Certifications claimed by the brand">
      {shown.map((c) => (
        <li
          key={c.id}
          className="inline-flex items-center gap-1 rounded-[var(--radius-input)] border border-rule bg-stock px-1.5 py-0.5 text-xs"
        >
          <ShieldCheckIcon aria-hidden className="size-3 text-muted-foreground" />
          {c.label}
        </li>
      ))}
      {more > 0 && <li className="text-xs text-muted-foreground">+{more} more</li>}
    </ul>
  );
}
