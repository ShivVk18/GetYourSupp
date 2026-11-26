import { after, connection } from "next/server";
import { collections } from "@/lib/db";
import { runScrape } from "@/lib/scraper/run";

// A full run reads three stores and takes a few minutes.
export const maxDuration = 600;

const STALE_MS = 15 * 60_000; // a "running" run older than this crashed

/** GET /api/scrape — the latest run: status, current step, counts. Poll this while a run is going. */
export async function GET() {
  await connection();
  const { runs } = await collections();
  const last = await runs.find().sort({ startedAt: -1 }).limit(1).next();
  return Response.json({ lastRun: last });
}

/** POST /api/scrape — start a scrape in the background (202), unless one is already running (409). */
export async function POST() {
  await connection();
  const { runs } = await collections();
  const running = await runs.findOne({
    status: "running",
    startedAt: { $gt: new Date(Date.now() - STALE_MS) },
  });
  if (running) {
    return Response.json({ error: "A scrape is already running", lastRun: running }, { status: 409 });
  }
  // runScrape records its own progress and any failure on the run document.
  after(() => runScrape().catch((e) => console.error("scrape failed", e)));
  return Response.json({ started: true }, { status: 202 });
}
