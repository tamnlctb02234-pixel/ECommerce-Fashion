import { route, ok, readJson } from "@/lib/http";
import { cartAddSchema } from "@/lib/validation/schemas";
import { resolveCartId, viewCart, addItem } from "@/lib/services/cart";

export const GET = route(async () => ok(await viewCart(await resolveCartId(false))));

export const POST = route(async (req: Request) => {
  const { variantId, quantity } = cartAddSchema.parse(await readJson(req));
  const cartId = (await resolveCartId(true))!;
  await addItem(cartId, variantId, quantity);
  return ok(await viewCart(cartId), { status: 201 });
});
