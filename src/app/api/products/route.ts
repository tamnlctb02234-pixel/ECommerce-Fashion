import { route, ok } from "@/lib/http";
import { listProducts } from "@/lib/services/catalog";
import { listingQuerySchema } from "@/lib/validation/schemas";

export const GET = route(async (req: Request) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const q = listingQuerySchema.parse(params);
  return ok(await listProducts(q));
});
