import { prisma } from "../db";
import { ApiError } from "../http";
import { hashPassword, verifyPassword } from "../auth/password";
import { randomToken, sha256 } from "../utils";
import { sendMail } from "../mail";
import { SITE_URL } from "../env";

export async function registerUser(input: { name: string; email: string; password: string }) {
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw new ApiError(409, "Email này đã được đăng ký");
  return prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password) },
    select: { id: true, role: true, email: true, name: true },
  });
}

// Luôn chạy bcrypt để thời gian phản hồi không tiết lộ email có tồn tại hay không.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5Rr7q8xk1K6u4D0b2D0y3mM0u1m3q1e";

export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, "Email hoặc mật khẩu không đúng");
  return { id: user.id, role: user.role };
}

export async function requestPasswordReset(email: string): Promise<{ emailed: boolean; devLink?: string }> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { emailed: true }; // không tiết lộ email có tồn tại
  const token = randomToken(32);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: await sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  const link = `${SITE_URL}/reset-password?token=${token}`;
  const sent = await sendMail(email, "Đặt lại mật khẩu", `Nhấp vào liên kết để đặt lại mật khẩu (hiệu lực 1 giờ):\n${link}`);
  if (!sent) {
    // Chưa cấu hình SMTP: chỉ in ra terminal máy chủ để phát triển. Không bao giờ trả link về trình duyệt.
    console.log(`[quên mật khẩu] SMTP chưa cấu hình. Liên kết cho ${email}: ${link}`);
  }
  return { emailed: sent };
}

export async function resetPassword(token: string, password: string) {
  const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash: await sha256(token) } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw new ApiError(400, "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn");
  await prisma.$transaction([
    prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(password) } }),
    prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
  ]);
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(current, user.passwordHash))) throw new ApiError(400, "Mật khẩu hiện tại không đúng");
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
}
