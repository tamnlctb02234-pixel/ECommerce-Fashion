import { route, ok, readJson, ApiError } from "@/lib/http";
import { cartUpdateSchema } from "@/lib/validation/schemas";
import { resolveCartId, viewCart, updateItem } from "@/lib/services/cart";

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { quantity } = cartUpdateSchema.parse(await readJson(req));
  const cartId = await resolveCartId(false);
  if (!cartId) throw new ApiError(404, "Giỏ hàng trống");
  await updateItem(cartId, (await params).id, quantity);
  return ok(await viewCart(cartId));
});

export const DELETE = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const cartId = await resolveCartId(false);
  if (!cartId) throw new ApiError(404, "Giỏ hàng trống");
  await updateItem(cartId, (await params).id, 0);
  return ok(await viewCart(cartId));
});
