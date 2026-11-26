import { connection } from "next/server";
import { collections } from "@/lib/db";
import { runScrape } from "@/lib/scraper/run";

export const maxDuration = 300;

/** GET /api/scrape — status of the latest scrape run. */
export async function GET() {
  await connection();
  const { runs } = await collections();
  const last = await runs.find().sort({ startedAt: -1 }).limit(1).next();
  return Response.json({ lastRun: last });
}

/** POST /api/scrape — scrape MuscleBlaze + HealthKart now (~30s). */
export async function POST() {
  await connection();
  const { runs } = await collections();
  const running = await runs.findOne({
    status: "running",
    startedAt: { $gt: new Date(Date.now() - 10 * 60_000) },
  });
  if (running) {
    return Response.json({ error: "A scrape is already running" }, { status: 409 });
  }
  try {
    const result = await runScrape();
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
