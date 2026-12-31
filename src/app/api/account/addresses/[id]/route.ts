import { route, ok, readJson, ApiError } from "@/lib/http";
import { addressSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  const data = addressSchema.parse(await readJson(req));
  const own = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!own) throw new ApiError(404, "Không tìm thấy địa chỉ");
  const address = await prisma.$transaction(async (tx) => {
    if (data.isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return tx.address.update({
      where: { id },
      data: { ...data, line2: data.line2 || null, postcode: data.postcode || null, isDefault: data.isDefault ?? own.isDefault },
    });
  });
  return ok({ address });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  const res = await prisma.address.deleteMany({ where: { id, userId: user.id } });
  if (res.count === 0) throw new ApiError(404, "Không tìm thấy địa chỉ");
  return ok({ ok: true });
});
