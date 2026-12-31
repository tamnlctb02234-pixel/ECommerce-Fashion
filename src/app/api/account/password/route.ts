import { route, ok, readJson } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/session";
import { changePassword } from "@/lib/services/account";

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const { currentPassword, newPassword } = changePasswordSchema.parse(await readJson(req));
  await changePassword(user.id, currentPassword, newPassword);
  return ok({ ok: true });
});
