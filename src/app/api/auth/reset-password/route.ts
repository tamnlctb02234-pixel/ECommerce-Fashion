import { route, ok, readJson } from "@/lib/http";
import { resetSchema } from "@/lib/validation/schemas";
import { resetPassword } from "@/lib/services/account";

export const POST = route(async (req: Request) => {
  const { token, password } = resetSchema.parse(await readJson(req));
  await resetPassword(token, password);
  return ok({ ok: true });
});
