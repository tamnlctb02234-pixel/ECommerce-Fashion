import { route, ok } from "@/lib/http";
import { productsByIds } from "@/lib/services/catalog";

export const GET = route(async (req: Request) => {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 8);
  return ok({ items: await productsByIds(ids) });
});
