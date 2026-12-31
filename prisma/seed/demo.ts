/**
 * DỮ LIỆU THỬ NGHIỆM — chỉ để phát triển và chạy test. Mọi bản ghi mang trạng thái DEMO
 * và chỉ hiển thị khi SHOW_DEMO_DATA=true. Tên, giá, ảnh ở đây KHÔNG phải sản phẩm thật.
 * Không dùng dữ liệu này cho cửa hàng thật.
 */
import "dotenv/config";
import { prisma } from "../../src/lib/db";
import { hashPassword } from "../../src/lib/auth/password";
import { slugify } from "../../src/lib/utils";

export const DEMO = {
  customer: { email: "demo.customer@example.test", password: "DemoPass123" },
  coupon: "DEMO10",
};

export async function seedDemo() {
  const cat = await prisma.category.upsert({
    where: { slug: "demo-category" },
    create: { name: "Danh mục thử nghiệm", slug: "demo-category", dataStatus: "DEMO" },
    update: {},
  });
  const brand = await prisma.brand.upsert({
    where: { slug: "demo-brand" },
    create: { name: "Thương hiệu thử nghiệm", slug: "demo-brand", dataStatus: "DEMO" },
    update: {},
  });
  for (let i = 1; i <= 14; i++) {
    const name = `Sản phẩm thử nghiệm ${String(i).padStart(2, "0")}`;
    const sku = `DEMO-${String(i).padStart(3, "0")}`;
    if (await prisma.product.findUnique({ where: { barcode: sku } })) continue;
    await prisma.product.create({
      data: {
        slug: `${slugify(name)}`, barcode: sku, name, description: "Sản phẩm DEMO phục vụ kiểm thử, không phải hàng hóa thật.",
        categoryId: cat.id, brandId: brand.id, priceMinor: 500 + i * 250, compareAtMinor: i % 4 === 0 ? 500 + i * 250 + 300 : null,
        quantityLabel: "100 g", nutriScore: "abcde"[i % 5], sourceName: "Dữ liệu thử nghiệm nội bộ", sourceUrl: "http://localhost/demo",
        dataStatus: "DEMO", lastSyncedAt: new Date(),
        variants: { create: { sku, label: "100 g", isDefault: true, inventory: { create: { quantity: i === 14 ? 0 : 20 } } } },
      },
    });
  }
  await prisma.coupon.upsert({
    where: { code: DEMO.coupon },
    create: { code: DEMO.coupon, type: "PERCENT", value: 10, isDemo: true },
    update: {},
  });
  await prisma.user.upsert({
    where: { email: DEMO.customer.email },
    create: { email: DEMO.customer.email, name: "Khách thử nghiệm", passwordHash: await hashPassword(DEMO.customer.password), isDemo: true },
    update: {},
  });
}

if (process.argv[1]?.includes("demo")) {
  seedDemo().then(() => console.log("Đã nạp dữ liệu DEMO (nhớ đặt SHOW_DEMO_DATA=true để xem).")).catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
}
