import { Prisma, DataStatus } from "@prisma/client";
import { prisma } from "../db";
import { SHOW_DEMO, toMinor } from "../env";
import type { ListingQuery } from "../validation/schemas";

export const visibleStatuses = (): DataStatus[] =>
  SHOW_DEMO ? ["VERIFIED", "UNAVAILABLE", "DEMO"] : ["VERIFIED", "UNAVAILABLE"];

export const baseWhere = (): Prisma.ProductWhereInput => ({
  isActive: true,
  dataStatus: { in: visibleStatuses() },
});

const cardInclude = {
  images: { orderBy: { position: "asc" as const }, take: 2 },
  brand: { select: { name: true, slug: true } },
  category: { select: { name: true, slug: true } },
  variants: { include: { inventory: true }, orderBy: { isDefault: "desc" as const } },
} satisfies Prisma.ProductInclude;

export type ProductCardRow = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string | null;
  image: string | null;
  image2: string | null;
  priceMinor: number | null;
  compareAtMinor: number | null;
  currency: string;
  variantId: string | null;
  stock: number;
  quantityLabel: string | null;
  dataStatus: DataStatus;
  isNew: boolean;
  isBestSeller: boolean;
  rating: number | null;
  reviewCount: number;
};

const NEW_DAYS = 14;

export function toCard(
  p: ProductCardRow,
  extra: { sold?: number; rating?: number | null; reviewCount?: number } = {},
): ProductCard {
  const v = p.variants[0];
  const onSale = p.priceMinor != null && p.compareAtMinor != null && p.compareAtMinor > p.priceMinor;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand?.name ?? null,
    category: p.category?.name ?? null,
    image: p.images[0]?.url ?? null,
    image2: p.images[1]?.url ?? null,
    priceMinor: p.priceMinor,
    compareAtMinor: onSale ? p.compareAtMinor : null,
    currency: p.currency,
    variantId: v?.id ?? null,
    stock: v?.inventory?.quantity ?? 0,
    quantityLabel: p.quantityLabel,
    dataStatus: p.dataStatus,
    isNew: Date.now() - p.createdAt.getTime() < NEW_DAYS * 864e5,
    isBestSeller: (extra.sold ?? 0) >= 1,
    rating: extra.rating ?? null,
    reviewCount: extra.reviewCount ?? 0,
  };
}

async function aggregates(ids: string[]) {
  if (!ids.length) return { sold: new Map<string, number>(), rating: new Map<string, { avg: number; n: number }>() };
  const [soldItems, ratingRows] = await Promise.all([
    prisma.orderItem.findMany({
      where: {
        variant: { productId: { in: ids } },
        order: { status: { not: "CANCELLED" }, isDemo: false },
      },
      select: { quantity: true, variant: { select: { productId: true } } },
    }),
    prisma.review.groupBy({
      by: ["productId"],
      where: { productId: { in: ids }, isVisible: true },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);
  const sold = new Map<string, number>();
  for (const item of soldItems) {
    const pid = item.variant?.productId;
    if (pid) sold.set(pid, (sold.get(pid) ?? 0) + item.quantity);
  }
  return {
    sold,
    rating: new Map(ratingRows.map((r) => [r.productId, { avg: r._avg.rating ?? 0, n: r._count._all }])),
  };
}

export async function cardsFor(rows: ProductCardRow[]): Promise<ProductCard[]> {
  const agg = await aggregates(rows.map((r) => r.id));
  return rows.map((r) =>
    toCard(r, { sold: agg.sold.get(r.id), rating: agg.rating.get(r.id)?.avg ?? null, reviewCount: agg.rating.get(r.id)?.n ?? 0 }),
  );
}

export async function listProducts(q: ListingQuery) {
  const where: Prisma.ProductWhereInput = { ...baseWhere() };
  const and: Prisma.ProductWhereInput[] = [];
  if (q.q) {
    and.push({
      OR: [
        { name: { contains: q.q } },
        { barcode: { equals: q.q } },
        { brand: { name: { contains: q.q } } },
        { category: { name: { contains: q.q } } },
      ],
    });
  }
  if (q.category) and.push({ category: { slug: q.category } });
  if (q.brand) and.push({ brand: { slug: { in: q.brand.split(",") } } });
  if (q.nutri) and.push({ nutriScore: { in: q.nutri.split(",").map((s) => s.toLowerCase()) } });
  if (q.minPrice != null || q.maxPrice != null) {
    and.push({
      priceMinor: {
        ...(q.minPrice != null ? { gte: toMinor(q.minPrice) } : {}),
        ...(q.maxPrice != null ? { lte: toMinor(q.maxPrice) } : {}),
      },
    });
  }
  if (q.inStock === "1") and.push({ variants: { some: { inventory: { quantity: { gt: 0 } } } }, priceMinor: { not: null } });
  if (q.rating) {
    const ids = await prisma.review.groupBy({
      by: ["productId"],
      where: { isVisible: true },
      _avg: { rating: true },
      having: { rating: { _avg: { gte: q.rating } } },
    });
    and.push({ id: { in: ids.map((i) => i.productId) } });
  }
  if (and.length) where.AND = and;

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ createdAt: "desc" }, { id: "asc" }];
  if (q.sort === "price_asc") orderBy = [{ priceMinor: { sort: "asc", nulls: "last" } }, { id: "asc" }];
  if (q.sort === "price_desc") orderBy = [{ priceMinor: { sort: "desc", nulls: "last" } }, { id: "asc" }];

  const skip = (q.page - 1) * q.pageSize;

  // Sắp xếp theo đánh giá / bán chạy cần dữ liệu tổng hợp nên sắp xếp theo id đã lọc.
  if (q.sort === "rating" || q.sort === "bestseller") {
    const ids = (await prisma.product.findMany({ where, select: { id: true } })).map((p) => p.id);
    const agg = await aggregates(ids);
    const score = (id: string) =>
      q.sort === "rating" ? (agg.rating.get(id)?.avg ?? 0) * 1000 + (agg.rating.get(id)?.n ?? 0) : (agg.sold.get(id) ?? 0);
    const sorted = [...ids].sort((a, b) => score(b) - score(a) || a.localeCompare(b));
    const pageIds = sorted.slice(skip, skip + q.pageSize);
    const rows = await prisma.product.findMany({ where: { id: { in: pageIds } }, include: cardInclude });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = pageIds.map((id) => byId.get(id)!).filter(Boolean);
    return { items: await cardsFor(ordered), total: ids.length, page: q.page, pageSize: q.pageSize };
  }

  const [rows, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy, skip, take: q.pageSize, include: cardInclude }),
    prisma.product.count({ where }),
  ]);
  return { items: await cardsFor(rows), total, page: q.page, pageSize: q.pageSize };
}

export async function listingFacets() {
  const where = baseWhere();
  const [categories, brands, nutri, price] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, slug: true, _count: { select: { products: { where } } } },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { name: true, slug: true, _count: { select: { products: { where } } } },
    }),
    prisma.product.groupBy({ by: ["nutriScore"], where: { ...where, nutriScore: { not: null } }, _count: { _all: true } }),
    prisma.product.aggregate({ where: { ...where, priceMinor: { not: null } }, _min: { priceMinor: true }, _max: { priceMinor: true } }),
  ]);
  return {
    categories: categories.filter((c) => c._count.products > 0),
    brands: brands.filter((b) => b._count.products > 0),
    nutri: nutri.map((n) => n.nutriScore!).sort(),
    priceMin: price._min.priceMinor,
    priceMax: price._max.priceMinor,
  };
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findFirst({
    where: { slug, ...baseWhere() },
    include: {
      images: { orderBy: { position: "asc" } },
      brand: true,
      category: true,
      detail: true,
      variants: { include: { inventory: true }, orderBy: { isDefault: "desc" } },
    },
  });
}

export async function productReviews(productId: string) {
  const [rows, agg] = await Promise.all([
    prisma.review.findMany({
      where: { productId, isVisible: true },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true } } },
    }),
    prisma.review.aggregate({ where: { productId, isVisible: true }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  return { rows, avg: agg._avg.rating, count: agg._count._all };
}

export async function relatedProducts(productId: string, categoryId: string | null, limit = 4) {
  const rows = await prisma.product.findMany({
    where: { ...baseWhere(), id: { not: productId }, ...(categoryId ? { categoryId } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: cardInclude,
  });
  return cardsFor(rows);
}

export async function productsByIds(ids: string[]) {
  if (!ids.length) return [];
  const rows = await prisma.product.findMany({ where: { ...baseWhere(), id: { in: ids } }, include: cardInclude });
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return cardsFor(rows);
}

export async function homeSections() {
  const where = baseWhere();
  const purchasable: Prisma.ProductWhereInput = { ...where, priceMinor: { not: null } };
  const [newest, soldItems, categories, trending] = await Promise.all([
    prisma.product.findMany({ where: purchasable, orderBy: { createdAt: "desc" }, take: 8, include: cardInclude }),
    prisma.orderItem.findMany({
      where: { variantId: { not: null }, order: { status: { not: "CANCELLED" }, isDemo: false } },
      select: { quantity: true, variant: { select: { productId: true } } },
    }),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, slug: true, description: true, _count: { select: { products: { where } } }, products: { where: { ...where, images: { some: {} } }, take: 1, select: { images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } } },
    }),
    // "Trending": sản phẩm được thêm vào wishlist nhiều nhất (hành vi thật của khách).
    prisma.wishlistItem.groupBy({ by: ["productId"], _count: { _all: true }, orderBy: { _count: { productId: "desc" } }, take: 8 }),
  ]);
  const soldByProduct = new Map<string, number>();
  for (const item of soldItems) {
    const pid = item.variant?.productId;
    if (pid) soldByProduct.set(pid, (soldByProduct.get(pid) ?? 0) + item.quantity);
  }
  const bestIds = [...soldByProduct.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([productId]) => productId);
  const [best, trend] = await Promise.all([
    productsByIds(bestIds),
    productsByIds(trending.map((t) => t.productId)),
  ]);
  return {
    newArrivals: await cardsFor(newest),
    bestSellers: best,
    trending: trend,
    categories: categories
      .filter((c) => c._count.products > 0)
      .map((c) => ({ name: c.name, slug: c.slug, description: c.description, count: c._count.products, image: c.products[0]?.images[0]?.url ?? null })),
    hasProducts: newest.length > 0,
  };
}

export async function searchSuggestions(term: string) {
  if (term.trim().length < 2) return [];
  const rows = await prisma.product.findMany({
    where: {
      ...baseWhere(),
      OR: [{ name: { contains: term } }, { brand: { name: { contains: term } } }],
    },
    take: 6,
    include: cardInclude,
    orderBy: { name: "asc" },
  });
  return rows.map((p) => toCard(p));
}
