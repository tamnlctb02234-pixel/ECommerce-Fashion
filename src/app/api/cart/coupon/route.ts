import { route, ok, readJson, ApiError } from "@/lib/http";
import { couponApplySchema } from "@/lib/validation/schemas";
import { resolveCartId, viewCart, applyCoupon, removeCoupon } from "@/lib/services/cart";

export const POST = route(async (req: Request) => {
  const { code } = couponApplySchema.parse(await readJson(req));
  const cartId = await resolveCartId(false);
  if (!cartId) throw new ApiError(422, "Giỏ hàng đang trống");
  await applyCoupon(cartId, code);
  return ok(await viewCart(cartId));
});

export const DELETE = route(async () => {
  const cartId = await resolveCartId(false);
  if (cartId) await removeCoupon(cartId);
  return ok(await viewCart(cartId));
});
