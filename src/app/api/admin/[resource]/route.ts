import { route, ok, readJson, ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/auth/session";
import { resources } from "@/lib/admin/resources";

type Ctx = { params: Promise<{ resource: string }> };

function find(name: string) {
  const r = resources[name];
  if (!r) throw new ApiError(404, "Tài nguyên không tồn tại");
  return r;
}

export const GET = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const r = find((await params).resource);
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.get("pageSize") ?? 20) || 20));
  return ok(await r.list({ q: sp.get("q") || undefined, filter: sp.get("filter") || undefined, page, pageSize }));
});

export const POST = route(async (req: Request, { params }: Ctx) => {
  await requireAdmin();
  const r = find((await params).resource);
  if (!r.create) throw new ApiError(405, "Không hỗ trợ tạo mới");
  return ok({ item: await r.create(await readJson(req)) }, { status: 201 });
});
