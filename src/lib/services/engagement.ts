import { prisma } from "../db";
import { ApiError } from "../http";
import { baseWhere } from "./catalog";

export async function toggleWishlist(userId: string, productId: string): Promise<boolean> {
  const exists = await prisma.product.count({ where: { id: productId, ...baseWhere() } });
  if (!exists) throw new ApiError(404, "Không tìm thấy sản phẩm");
  const wl = await prisma.wishlist.upsert({ where: { userId }, create: { userId }, update: {} });
  const item = await prisma.wishlistItem.findUnique({ where: { wishlistId_productId: { wishlistId: wl.id, productId } } });
  if (item) {
    await prisma.wishlistItem.delete({ where: { id: item.id } });
    return false;
  }
  await prisma.wishlistItem.create({ data: { wishlistId: wl.id, productId } });
  return true;
}

export async function wishlistProductIds(userId: string): Promise<string[]> {
  const wl = await prisma.wishlist.findUnique({ where: { userId }, include: { items: { orderBy: { createdAt: "desc" } } } });
  return wl?.items.map((i) => i.productId) ?? [];
}

// Chỉ khách đã nhận hàng sản phẩm đó mới được đánh giá, để tránh đánh giá giả.
export async function canReview(userId: string, productId: string): Promise<boolean> {
  const n = await prisma.orderItem.count({
    where: { order: { userId, status: "DELIVERED" }, variant: { productId } },
  });
  return n > 0;
}

export async function submitReview(userId: string, productId: string, data: { rating: number; title?: string; body: string }) {
  if (!(await canReview(userId, productId))) throw new ApiError(403, "Bạn chỉ có thể đánh giá sản phẩm đã mua và nhận hàng");
  return prisma.review.upsert({
    where: { productId_userId: { productId, userId } },
    create: { productId, userId, rating: data.rating, title: data.title || null, body: data.body },
    update: { rating: data.rating, title: data.title || null, body: data.body, isVisible: true },
  });
}
