import { route, ok } from "@/lib/http";
import { searchSuggestions } from "@/lib/services/catalog";

export const GET = route(async (req: Request) => {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return ok({ items: await searchSuggestions(q.slice(0, 100)) });
});
