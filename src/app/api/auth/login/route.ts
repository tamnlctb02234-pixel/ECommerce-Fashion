import { route, ok, readJson, ApiError } from "@/lib/http";
import { loginSchema } from "@/lib/validation/schemas";
import { authenticate } from "@/lib/services/account";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const POST = route(async (req: Request) => {
  const data = loginSchema.parse(await readJson(req));
  if (!rateLimit(`login:${clientIp(req)}:${data.email}`, 8, 60_000 * 10)) {
    throw new ApiError(429, "Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 10 phút.");
  }
  const user = await authenticate(data.email, data.password);
  await setSessionCookie({ userId: user.id, role: user.role });
  return ok({ ok: true, role: user.role });
});
