import { route, ok, readJson, ApiError } from "@/lib/http";
import { registerSchema } from "@/lib/validation/schemas";
import { registerUser } from "@/lib/services/account";
import { setSessionCookie } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const POST = route(async (req: Request) => {
  if (!rateLimit(`reg:${clientIp(req)}`, 10, 60_000 * 10)) throw new ApiError(429, "Quá nhiều lần thử. Vui lòng thử lại sau.");
  const data = registerSchema.parse(await readJson(req));
  const user = await registerUser(data);
  await setSessionCookie({ userId: user.id, role: user.role });
  return ok({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, { status: 201 });
});
