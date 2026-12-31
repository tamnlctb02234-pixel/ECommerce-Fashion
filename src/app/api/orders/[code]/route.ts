import { route, ok, ApiError } from "@/lib/http";
import { getOrderForViewer } from "@/lib/services/orders";

export const GET = route(async (req: Request, { params }: { params: Promise<{ code: string }> }) => {
  const token = new URL(req.url).searchParams.get("t") ?? undefined;
  const order = await getOrderForViewer((await params).code, token);
  if (!order) throw new ApiError(404, "Không tìm thấy đơn hàng");
  return ok({ order });
});
