import { route, ok, readJson, ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/auth/session";
import { resources } from "@/lib/admin/resources";

type Ctx = { params: Promise<{ resource: string; id: string }> };

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const r = resources[resource];
  if (!r?.update) throw new ApiError(405, "Không hỗ trợ cập nhật");
  return ok({ item: await r.update(id, await readJson(req)) });
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const { resource, id } = await params;
  const r = resources[resource];
  if (!r?.remove) throw new ApiError(405, "Không hỗ trợ xóa");
  await r.remove(id);
  return ok({ ok: true });
});
