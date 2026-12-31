// Nạp dữ liệu DEMO vào CSDL TEST (không bao giờ chạy trên CSDL thật) và tạo admin test.
import "dotenv/config";

export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/atelier_larder_test?schema=public";
  if (!/test/i.test(url)) throw new Error("Từ chối chạy: TEST_DATABASE_URL phải trỏ tới CSDL có chữ 'test'.");
  process.env.DATABASE_URL = url;
  const { prisma } = await import("../src/lib/db");
  const { seedDemo } = await import("../prisma/seed/demo");
  const { hashPassword } = await import("../src/lib/auth/password");
  await seedDemo();
  await prisma.user.upsert({
    where: { email: "admin.test@example.test" },
    create: { email: "admin.test@example.test", name: "Admin Test", role: "ADMIN", isDemo: true, passwordHash: await hashPassword("AdminPass123") },
    update: { role: "ADMIN" },
  });
  await prisma.$disconnect();
}
