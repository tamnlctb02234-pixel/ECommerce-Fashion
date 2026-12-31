import { route, ok, readJson, ApiError } from "@/lib/http";
import { forgotSchema } from "@/lib/validation/schemas";
import { requestPasswordReset } from "@/lib/services/account";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { SMTP_CONFIGURED } from "@/lib/env";

export const POST = route(async (req: Request) => {
  if (!rateLimit(`forgot:${clientIp(req)}`, 5, 60_000 * 15)) throw new ApiError(429, "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
  const { email } = forgotSchema.parse(await readJson(req));
  await requestPasswordReset(email);
  return ok({
    ok: true,
    emailConfigured: SMTP_CONFIGURED,
    message: SMTP_CONFIGURED
      ? "Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu."
      : "Máy chủ chưa cấu hình SMTP nên không gửi được email. Quản trị viên có thể lấy liên kết trong terminal chạy máy chủ.",
  });
});
