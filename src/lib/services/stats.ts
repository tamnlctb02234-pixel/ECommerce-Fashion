import { prisma } from "../db";
import { SHOW_DEMO } from "../env";

export async function dashboardStats(days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  const orderWhere = { status: { not: "CANCELLED" as const }, ...(SHOW_DEMO ? {} : { isDemo: false }) };

  const [revenue, orders, customers, products, pending, recentOrders, lowStock, soldItems] = await Promise.all([
    prisma.order.aggregate({ where: orderWhere, _sum: { totalMinor: true } }),
    prisma.order.count({ where: orderWhere }),
    prisma.user.count({ where: { role: "CUSTOMER", ...(SHOW_DEMO ? {} : { isDemo: false }) } }),
    prisma.product.groupBy({ by: ["dataStatus"], _count: { _all: true } }),
    prisma.order.count({ where: { status: "PENDING", ...(SHOW_DEMO ? {} : { isDemo: false }) } }),
    prisma.order.findMany({
      where: { ...orderWhere, createdAt: { gte: since } },
      select: { createdAt: true, totalMinor: true },
    }),
    prisma.inventory.count({ where: { quantity: { lte: 5 } } }),
    prisma.orderItem.findMany({
      where: { order: orderWhere },
      select: { productName: true, quantity: true },
    }),
  ]);

  // Tổng hợp doanh thu & số đơn theo ngày (tương thích cả SQLite lẫn PostgreSQL).
  const byDay = new Map<string, { revenue: number; orders: number }>();
  for (const o of recentOrders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const cur = byDay.get(key) ?? { revenue: 0, orders: 0 };
    cur.revenue += o.totalMinor;
    cur.orders += 1;
    byDay.set(key, cur);
  }

  // Lấp các ngày không có đơn bằng 0 để biểu đồ liên tục.
  const chart = Array.from({ length: days }, (_, i) => {
    const d = new Date(since.getTime() + (i + 1) * 864e5);
    const key = d.toISOString().slice(0, 10);
    const row = byDay.get(key);
    return { day: key, revenueMinor: row?.revenue ?? 0, orders: row?.orders ?? 0 };
  });

  // Top 5 sản phẩm bán chạy.
  const byProduct = new Map<string, number>();
  for (const it of soldItems) {
    byProduct.set(it.productName, (byProduct.get(it.productName) ?? 0) + it.quantity);
  }
  const topProducts = [...byProduct.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, sold]) => ({ name, sold }));

  return {
    revenueMinor: revenue._sum.totalMinor ?? 0,
    orders,
    customers,
    pending,
    lowStock,
    products: Object.fromEntries(products.map((p) => [p.dataStatus, p._count._all])) as Record<string, number>,
    chart,
    topProducts,
  };
}
