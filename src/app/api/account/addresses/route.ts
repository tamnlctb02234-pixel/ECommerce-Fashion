import { route, ok, readJson } from "@/lib/http";
import { addressSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const GET = route(async () => {
  const user = await requireUser();
  return ok({ addresses: await prisma.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] }) });
});

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const data = addressSchema.parse(await readJson(req));
  const count = await prisma.address.count({ where: { userId: user.id } });
  const makeDefault = data.isDefault || count === 0;
  const address = await prisma.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return tx.address.create({
      data: { ...data, line2: data.line2 || null, postcode: data.postcode || null, isDefault: makeDefault, userId: user.id },
    });
  });
  return ok({ address }, { status: 201 });
});
