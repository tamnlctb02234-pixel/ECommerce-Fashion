import { route, ok, readJson } from "@/lib/http";
import { profileSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const GET = route(async () => ok({ user: await requireUser() }));

export const PATCH = route(async (req: Request) => {
  const user = await requireUser();
  const data = profileSchema.parse(await readJson(req));
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: data.name, phone: data.phone || null },
    select: { id: true, name: true, email: true, phone: true },
  });
  return ok({ user: updated });
});
