import { prisma } from "../db";
import { getSession } from "../auth/session";

const orderInclude = { items: true, payment: true } as const;

// Chủ đơn (đã đăng nhập), admin, hoặc người có accessToken của đơn mới xem được.
export async function getOrderForViewer(code: string, token?: string) {
  const order = await prisma.order.findUnique({ where: { code }, include: orderInclude });
  if (!order) return null;
  if (token && token === order.accessToken) return order;
  const s = await getSession();
  if (s && (s.role === "ADMIN" || s.userId === order.userId)) return order;
  return null;
}

export async function ordersOfUser(userId: string) {
  return prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: orderInclude });
}
