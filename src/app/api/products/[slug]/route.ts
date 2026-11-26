import { connection } from "next/server";
import { getLine } from "@/lib/queries";

/** GET /api/products/:slug — one product with every size, flavour and store price. */
export async function GET(_req: Request, ctx: RouteContext<"/api/products/[slug]">) {
  await connection();
  const { slug } = await ctx.params;
  const data = await getLine(slug);
  if (!data) return Response.json({ error: "No product with that id" }, { status: 404 });
  return Response.json(data);
}
