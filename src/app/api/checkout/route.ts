import { route, ok, readJson, ApiError } from "@/lib/http";
import { checkoutSchema } from "@/lib/validation/schemas";
import { resolveCartId } from "@/lib/services/cart";
import { placeOrder } from "@/lib/services/checkout";
import { getSession } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const POST = route(async (req: Request) => {
  if (!rateLimit(`checkout:${clientIp(req)}`, 20, 60_000 * 10)) throw new ApiError(429, "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
  const data = checkoutSchema.parse(await readJson(req));
  const cartId = await resolveCartId(false);
  if (!cartId) throw new ApiError(422, "Giỏ hàng đang trống");
  const session = await getSession();
  const result = await placeOrder(cartId, session?.userId ?? null, data);
  return ok(result, { status: 201 });
});
