import { route, ok, readJson, ApiError } from "@/lib/http";
import { newsletterSchema } from "@/lib/validation/schemas";
import { prisma } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const POST = route(async (req: Request) => {
  if (!rateLimit(`news:${clientIp(req)}`, 5, 60_000 * 10)) throw new ApiError(429, "Quá nhiều yêu cầu.");
  const { email } = newsletterSchema.parse(await readJson(req));
  await prisma.subscriber.upsert({ where: { email }, create: { email }, update: {} });
  return ok({ ok: true }, { status: 201 });
});
