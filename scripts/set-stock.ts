/** Đặt tồn kho hàng loạt cho sản phẩm VERIFIED. Ví dụ: npm run stock:set -- --all 10 */
import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const i = process.argv.indexOf("--all");
  const qty = Number(process.argv[i + 1]);
  if (i < 0 || !Number.isInteger(qty) || qty < 0) throw new Error("Cách dùng: npm run stock:set -- --all <số lượng>");
  const res = await prisma.inventory.updateMany({ where: { variant: { product: { dataStatus: "VERIFIED" } } }, data: { quantity: qty } });
  console.log(`Đã đặt tồn kho = ${qty} cho ${res.count} biến thể. Đây là số lượng do bạn khai báo.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
