/** Tạo tài khoản quản trị đầu tiên từ ADMIN_EMAIL / ADMIN_PASSWORD trong .env. */
import "dotenv/config";
import { prisma } from "../../src/lib/db";
import { hashPassword } from "../../src/lib/auth/password";
import { passwordRule } from "../../src/lib/validation/schemas";

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Thiếu ADMIN_EMAIL hoặc ADMIN_PASSWORD trong .env");
  passwordRule.parse(password);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, name: "Quản trị viên", passwordHash: await hashPassword(password), role: "ADMIN" },
    update: { role: "ADMIN", passwordHash: await hashPassword(password) },
  });
  console.log(`Đã tạo/cập nhật admin: ${user.email}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
