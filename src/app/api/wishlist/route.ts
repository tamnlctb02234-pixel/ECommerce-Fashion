import { route, ok, readJson } from "@/lib/http";
import { z } from "zod";
import { getSession, requireUser } from "@/lib/auth/session";
import { toggleWishlist, wishlistProductIds } from "@/lib/services/engagement";

export const GET = route(async () => {
  const s = await getSession();
  return ok({ ids: s ? await wishlistProductIds(s.userId) : [] });
});

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const { productId } = z.object({ productId: z.string().min(1) }).parse(await readJson(req));
  const added = await toggleWishlist(user.id, productId);
  return ok({ added });
});
