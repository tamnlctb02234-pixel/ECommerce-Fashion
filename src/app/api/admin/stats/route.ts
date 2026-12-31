import { route, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth/session";
import { dashboardStats } from "@/lib/services/stats";

export const GET = route(async () => {
  await requireAdmin();
  return ok(await dashboardStats(30));
});
