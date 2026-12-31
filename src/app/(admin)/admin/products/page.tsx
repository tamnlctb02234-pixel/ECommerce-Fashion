import { prisma } from "@/lib/db";
import { ProductsAdmin } from "@/components/admin/Pages";
import { CURRENCY } from "@/lib/env";
export default async function Page() {
  const [b, c] = await Promise.all([prisma.brand.findMany({ orderBy: { name: "asc" } }), prisma.category.findMany({ orderBy: { name: "asc" } })]);
  return <ProductsAdmin currency={CURRENCY} brands={b.map((x) => ({ value: x.id, label: x.name }))} categories={c.map((x) => ({ value: x.id, label: x.name }))} />;
}
