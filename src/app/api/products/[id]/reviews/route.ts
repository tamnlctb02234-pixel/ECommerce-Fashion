import { route, ok, readJson } from "@/lib/http";
import { reviewSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/session";
import { submitReview } from "@/lib/services/engagement";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await params;
  const data = reviewSchema.parse(await readJson(req));
  await submitReview(user.id, id, data);
  return ok({ ok: true }, { status: 201 });
});
