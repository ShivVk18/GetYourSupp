import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard, DashboardSkeleton } from "@/components/dashboard/dashboard";

export const metadata: Metadata = {
  title: "Dashboard · Get Your Protein",
  description: "Every MuscleBlaze product, its cheapest price across MuscleBlaze and HealthKart, ranked by value.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
