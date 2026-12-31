import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { ApiError } from "../http";
import { CURRENCY, currencyDigits, toMinor } from "../env";
import { slugify, randomToken } from "../utils";
import { cancelRestock } from "../services/checkout";

const D = 10 ** currencyDigits();
const major = (m: number | null) => (m == null ? null : m / D);
const optNum = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().nullable());
const optStr = z.preprocess((v) => (v === "" || v == null ? null : String(v)), z.string().nullable());
const optDate = z.preprocess((v) => (v === "" || v == null ? null : new Date(String(v))), z.date().nullable());
const int = z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int());

export type ListArgs = { q?: string; page: number; pageSize: number; filter?: string };
export type ListResult = { rows: Record<string, unknown>[]; total: number };

export interface Resource {
  list(a: ListArgs): Promise<ListResult>;
  create?(data: unknown): Promise<unknown>;
  update?(id: string, data: unknown): Promise<unknown>;
  remove?(id: string): Promise<void>;
}

const page = (a: ListArgs) => ({ skip: (a.page - 1) * a.pageSize, take: a.pageSize });

/* ---------------- products ---------------- */
const productSchema = z.object({
  name: z.string().trim().min(2).max(200),
  barcode: optStr,
  description: optStr,
  brandId: optStr,
  categoryId: optStr,
  priceMajor: optNum,
  compareAtMajor: optNum,
  quantityLabel: optStr,
  imageUrl: z.preprocess((v) => (v === "" ? null : v), z.string().max(500).regex(/^(\/|https?:\/\/)/, "Ảnh phải là đường dẫn /... hoặc https://").nullish().transform((v) => v ?? null)),
  stock: int.pipe(z.number().min(0).max(100000)),
  isActive: z.boolean().default(true),
  dataStatus: z.enum(["VERIFIED", "DEMO", "UNAVAILABLE"]),
  sourceName: z.string().trim().min(2).max(120),
  sourceUrl: z.string().trim().url().max(500),
});

const products: Resource = {
  async list(a) {
    const where: Prisma.ProductWhereInput = a.q ? { OR: [{ name: { contains: a.q } }, { barcode: a.q }] } : {};
    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where, orderBy: { createdAt: "desc" }, ...page(a),
        include: { images: { orderBy: { position: "asc" }, take: 1 }, variants: { include: { inventory: true }, take: 1 }, brand: true, category: true },
      }),
      prisma.product.count({ where }),
    ]);
    return {
      total,
      rows: rows.map((p) => ({
        id: p.id, name: p.name, barcode: p.barcode, description: p.description, brandId: p.brandId, categoryId: p.categoryId,
        brandName: p.brand?.name ?? "—", categoryName: p.category?.name ?? "—",
        priceMajor: major(p.priceMinor), compareAtMajor: major(p.compareAtMinor), quantityLabel: p.quantityLabel,
        imageUrl: p.images[0]?.url ?? null, stock: p.variants[0]?.inventory?.quantity ?? 0, isActive: p.isActive,
        dataStatus: p.dataStatus, sourceName: p.sourceName, sourceUrl: p.sourceUrl,
        lastSyncedAt: p.lastSyncedAt?.toISOString() ?? null,
      })),
    };
  },
  async create(raw) {
    const d = productSchema.parse(raw);
    const base = slugify(d.name) || "san-pham";
    const slug = `${base}-${randomToken(3)}`;
    if (d.barcode && (await prisma.product.findUnique({ where: { barcode: d.barcode } }))) throw new ApiError(409, "Mã vạch đã tồn tại");
    return prisma.product.create({
      data: {
        slug, name: d.name, barcode: d.barcode, description: d.description, brandId: d.brandId, categoryId: d.categoryId,
        priceMinor: d.priceMajor == null ? null : toMinor(d.priceMajor), compareAtMinor: d.compareAtMajor == null ? null : toMinor(d.compareAtMajor),
        currency: CURRENCY, quantityLabel: d.quantityLabel, isActive: d.isActive, dataStatus: d.dataStatus,
        sourceName: d.sourceName, sourceUrl: d.sourceUrl, lastSyncedAt: new Date(),
        images: d.imageUrl ? { create: { url: d.imageUrl, alt: d.name, position: 0 } } : undefined,
        variants: { create: { sku: d.barcode || `AL-${randomToken(4).toUpperCase()}`, label: d.quantityLabel || "Mặc định", isDefault: true, inventory: { create: { quantity: d.stock } } } },
      },
    });
  },
  async update(id, raw) {
    const d = productSchema.parse(raw);
    const p = await prisma.product.findUnique({ where: { id }, include: { variants: true, images: { orderBy: { position: "asc" }, take: 1 } } });
    if (!p) throw new ApiError(404, "Không tìm thấy sản phẩm");
    if (d.barcode && d.barcode !== p.barcode && (await prisma.product.findUnique({ where: { barcode: d.barcode } }))) throw new ApiError(409, "Mã vạch đã tồn tại");
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          name: d.name, barcode: d.barcode, description: d.description, brandId: d.brandId, categoryId: d.categoryId,
          priceMinor: d.priceMajor == null ? null : toMinor(d.priceMajor), compareAtMinor: d.compareAtMajor == null ? null : toMinor(d.compareAtMajor),
          quantityLabel: d.quantityLabel, isActive: d.isActive, dataStatus: d.dataStatus, sourceName: d.sourceName, sourceUrl: d.sourceUrl,
        },
      });
      const img = p.images[0];
      if (d.imageUrl && img) await tx.productImage.update({ where: { id: img.id }, data: { url: d.imageUrl } });
      else if (d.imageUrl) await tx.productImage.create({ data: { productId: id, url: d.imageUrl, alt: d.name, position: 0 } });
      else if (img) await tx.productImage.delete({ where: { id: img.id } });
      const v = p.variants.find((x) => x.isDefault) ?? p.variants[0];
      if (v) await tx.inventory.upsert({ where: { variantId: v.id }, create: { variantId: v.id, quantity: d.stock }, update: { quantity: d.stock } });
    });
    return { id };
  },
  async remove(id) {
    const used = await prisma.orderItem.count({ where: { variant: { productId: id } } });
    if (used > 0) {
      // Giữ lịch sử đơn hàng: chỉ ẩn khỏi cửa hàng.
      await prisma.product.update({ where: { id }, data: { isActive: false } });
      throw new ApiError(409, "Sản phẩm đã có trong đơn hàng nên không thể xóa. Đã chuyển sang trạng thái ẩn.");
    }
    await prisma.product.delete({ where: { id } });
  },
};

/* ---------------- categories ---------------- */
const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: optStr,
  sortOrder: int,
  offTag: optStr,
});
const categories: Resource = {
  async list(a) {
    const where: Prisma.CategoryWhereInput = a.q ? { name: { contains: a.q } } : {};
    const [rows, total] = await Promise.all([
      prisma.category.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], ...page(a), include: { _count: { select: { products: true } } } }),
      prisma.category.count({ where }),
    ]);
    return { total, rows: rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder, offTag: c.offTag, productCount: c._count.products })) };
  },
  async create(raw) {
    const d = categorySchema.parse(raw);
    const slug = slugify(d.name);
    if (await prisma.category.findUnique({ where: { slug } })) throw new ApiError(409, "Danh mục đã tồn tại");
    return prisma.category.create({ data: { ...d, slug } });
  },
  async update(id, raw) {
    const d = categorySchema.parse(raw);
    return prisma.category.update({ where: { id }, data: d });
  },
  async remove(id) {
    await prisma.category.delete({ where: { id } }); // sản phẩm giữ lại (SetNull)
  },
};

/* ---------------- brands ---------------- */
const brandSchema = z.object({ name: z.string().trim().min(1).max(100) });
const brands: Resource = {
  async list(a) {
    const where: Prisma.BrandWhereInput = a.q ? { name: { contains: a.q } } : {};
    const [rows, total] = await Promise.all([
      prisma.brand.findMany({ where, orderBy: { name: "asc" }, ...page(a), include: { _count: { select: { products: true } } } }),
      prisma.brand.count({ where }),
    ]);
    return { total, rows: rows.map((b) => ({ id: b.id, name: b.name, slug: b.slug, productCount: b._count.products })) };
  },
  async create(raw) {
    const d = brandSchema.parse(raw);
    const slug = slugify(d.name);
    if (await prisma.brand.findFirst({ where: { OR: [{ slug }, { name: d.name }] } })) throw new ApiError(409, "Thương hiệu đã tồn tại");
    return prisma.brand.create({ data: { name: d.name, slug } });
  },
  async update(id, raw) {
    const d = brandSchema.parse(raw);
    return prisma.brand.update({ where: { id }, data: { name: d.name } });
  },
  async remove(id) {
    await prisma.brand.delete({ where: { id } });
  },
};

/* ---------------- coupons ---------------- */
const couponSchema = z
  .object({
    code: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, - và _").transform((s) => s.toUpperCase()),
    type: z.enum(["PERCENT", "FIXED"]),
    value: z.preprocess((v) => Number(v), z.number().positive()),
    minSubtotalMajor: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0)),
    maxUses: optNum,
    startsAt: optDate,
    expiresAt: optDate,
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.type !== "PERCENT" || (d.value > 0 && d.value <= 100), { message: "Phần trăm phải từ 1 đến 100", path: ["value"] });

const couponData = (d: z.infer<typeof couponSchema>) => ({
  code: d.code, type: d.type, value: d.type === "PERCENT" ? Math.round(d.value) : toMinor(d.value),
  minSubtotal: toMinor(d.minSubtotalMajor), maxUses: d.maxUses, startsAt: d.startsAt, expiresAt: d.expiresAt, isActive: d.isActive,
});

const coupons: Resource = {
  async list(a) {
    const where: Prisma.CouponWhereInput = a.q ? { code: { contains: a.q } } : {};
    const [rows, total] = await Promise.all([prisma.coupon.findMany({ where, orderBy: { createdAt: "desc" }, ...page(a) }), prisma.coupon.count({ where })]);
    return {
      total,
      rows: rows.map((c) => ({
        id: c.id, code: c.code, type: c.type, value: c.type === "PERCENT" ? c.value : c.value / D, minSubtotalMajor: c.minSubtotal / D,
        maxUses: c.maxUses, usedCount: c.usedCount, startsAt: c.startsAt?.toISOString().slice(0, 16) ?? "", expiresAt: c.expiresAt?.toISOString().slice(0, 16) ?? "", isActive: c.isActive,
      })),
    };
  },
  async create(raw) {
    const d = couponSchema.parse(raw);
    if (await prisma.coupon.findUnique({ where: { code: d.code } })) throw new ApiError(409, "Mã giảm giá đã tồn tại");
    return prisma.coupon.create({ data: couponData(d) });
  },
  async update(id, raw) {
    return prisma.coupon.update({ where: { id }, data: couponData(couponSchema.parse(raw)) });
  },
  async remove(id) {
    await prisma.coupon.delete({ where: { id } });
  },
};

/* ---------------- banners ---------------- */
const bannerSchema = z.object({
  placement: z.enum(["hero", "promo", "announcement"]),
  eyebrow: optStr,
  title: z.string().trim().min(2).max(160),
  subtitle: optStr,
  ctaLabel: optStr,
  ctaHref: z.preprocess((v) => (v === "" ? null : v), z.string().max(300).regex(/^(\/|https?:\/\/)/, "Liên kết phải bắt đầu bằng / hoặc https://").nullish().transform((v) => v ?? null)),
  imageUrl: z.preprocess((v) => (v === "" ? null : v), z.string().max(500).regex(/^(\/|https?:\/\/)/, "Ảnh phải là đường dẫn /... hoặc https://").nullish().transform((v) => v ?? null)),
  sortOrder: int,
  isActive: z.boolean().default(true),
});
const banners: Resource = {
  async list(a) {
    const [rows, total] = await Promise.all([prisma.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }], ...page(a) }), prisma.banner.count()]);
    return { total, rows };
  },
  create: (raw) => prisma.banner.create({ data: bannerSchema.parse(raw) }),
  update: (id, raw) => prisma.banner.update({ where: { id }, data: bannerSchema.parse(raw) }),
  remove: async (id) => void (await prisma.banner.delete({ where: { id } })),
};

/* ---------------- reviews ---------------- */
const reviews: Resource = {
  async list(a) {
    const [rows, total] = await Promise.all([
      prisma.review.findMany({ orderBy: { createdAt: "desc" }, ...page(a), include: { product: { select: { name: true } }, user: { select: { name: true, email: true } } } }),
      prisma.review.count(),
    ]);
    return { total, rows: rows.map((r) => ({ id: r.id, productName: r.product.name, userName: r.user.name, rating: r.rating, title: r.title, body: r.body, isVisible: r.isVisible, createdAt: r.createdAt.toISOString() })) };
  },
  update: (id, raw) => prisma.review.update({ where: { id }, data: { isVisible: z.object({ isVisible: z.boolean() }).parse(raw).isVisible } }),
  remove: async (id) => void (await prisma.review.delete({ where: { id } })),
};

/* ---------------- orders ---------------- */
const ORDER_FLOW: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};
const orders: Resource = {
  async list(a) {
    const where: Prisma.OrderWhereInput = {
      ...(a.filter ? { status: a.filter as never } : {}),
      ...(a.q ? { OR: [{ code: { contains: a.q } }, { email: { contains: a.q } }, { fullName: { contains: a.q } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, ...page(a), include: { items: true, payment: true } }),
      prisma.order.count({ where }),
    ]);
    return {
      total,
      rows: rows.map((o) => ({
        id: o.id, code: o.code, status: o.status, email: o.email, fullName: o.fullName, phone: o.phone,
        address: [o.line1, o.line2, o.city, o.postcode, o.country].filter(Boolean).join(", "),
        totalMinor: o.totalMinor, currency: o.currency, shippingMethod: o.shippingMethod, isDemo: o.isDemo, note: o.note,
        paymentMethod: o.payment?.method, paymentStatus: o.payment?.status, createdAt: o.createdAt.toISOString(),
        items: o.items.map((i) => ({ name: i.productName, variant: i.variantLabel, qty: i.quantity, unitMinor: i.unitMinor })),
        nextStatuses: ORDER_FLOW[o.status],
      })),
    };
  },
  async update(id, raw) {
    const { status } = z.object({ status: z.enum(["PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"]) }).parse(raw);
    const o = await prisma.order.findUnique({ where: { id }, include: { payment: true } });
    if (!o) throw new ApiError(404, "Không tìm thấy đơn hàng");
    if (!ORDER_FLOW[o.status].includes(status)) throw new ApiError(422, `Không thể chuyển từ ${o.status} sang ${status}`);
    await prisma.order.update({ where: { id }, data: { status } });
    if (status === "CANCELLED") {
      await cancelRestock(id);
      if (o.payment && o.payment.status !== "PAID") await prisma.payment.update({ where: { orderId: id }, data: { status: "FAILED" } });
    }
    // COD: tiền thu khi giao hàng thành công.
    if (status === "DELIVERED" && o.payment?.method === "COD") await prisma.payment.update({ where: { orderId: id }, data: { status: "PAID" } });
    return { id };
  },
};

/* ---------------- customers ---------------- */
const customers: Resource = {
  async list(a) {
    const where: Prisma.UserWhereInput = a.q ? { OR: [{ email: { contains: a.q } }, { name: { contains: a.q } }] } : {};
    const [rows, total] = await Promise.all([
      prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, ...page(a), include: { _count: { select: { orders: true } } } }),
      prisma.user.count({ where }),
    ]);
    return { total, rows: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, orderCount: u._count.orders, createdAt: u.createdAt.toISOString() })) };
  },
};

/* ---------------- inventory ---------------- */
const inventory: Resource = {
  async list(a) {
    const where: Prisma.ProductVariantWhereInput = a.q ? { OR: [{ product: { name: { contains: a.q } } }, { sku: { contains: a.q } }] } : {};
    const [rows, total] = await Promise.all([
      prisma.productVariant.findMany({ where, ...page(a), orderBy: { product: { name: "asc" } }, include: { product: { select: { name: true, dataStatus: true } }, inventory: true } }),
      prisma.productVariant.count({ where }),
    ]);
    return { total, rows: rows.map((v) => ({ id: v.id, productName: v.product.name, sku: v.sku, label: v.label, dataStatus: v.product.dataStatus, quantity: v.inventory?.quantity ?? 0 })) };
  },
  async update(id, raw) {
    const { quantity } = z.object({ quantity: z.number().int().min(0).max(100000) }).parse(raw);
    await prisma.inventory.upsert({ where: { variantId: id }, create: { variantId: id, quantity }, update: { quantity } });
    return { id };
  },
};

/* ---------------- product details ---------------- */
const detailSchema = z.object({
  material: optStr,
  color: optStr,
  fit: optStr,
  sizeGuide: optStr,
  careInstructions: optStr,
  styleNotes: optStr,
  weight: optStr,
  season: optStr,
  warranty: optStr,
});
const details: Resource = {
  async list(a) {
    const where: Prisma.ProductWhereInput = a.q
      ? { OR: [{ name: { contains: a.q } }, { barcode: { contains: a.q } }, { detail: { material: { contains: a.q } } }] }
      : {};
    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { name: "asc" },
        ...page(a),
        include: { detail: true, category: { select: { name: true } } },
      }),
      prisma.product.count({ where }),
    ]);
    return {
      total,
      rows: rows.map((p) => ({
        id: p.id,
        productName: p.name,
        categoryName: p.category?.name ?? "—",
        material: p.detail?.material ?? "",
        color: p.detail?.color ?? "",
        fit: p.detail?.fit ?? "",
        sizeGuide: p.detail?.sizeGuide ?? "",
        careInstructions: p.detail?.careInstructions ?? "",
        styleNotes: p.detail?.styleNotes ?? "",
        weight: p.detail?.weight ?? "",
        season: p.detail?.season ?? "",
        warranty: p.detail?.warranty ?? "",
      })),
    };
  },
  async update(id, raw) {
    const d = detailSchema.parse(raw);
    const p = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!p) throw new ApiError(404, "Không tìm thấy sản phẩm");
    await prisma.productDetail.upsert({
      where: { productId: id },
      create: { productId: id, ...d },
      update: d,
    });
    return { id };
  },
};

export const resources: Record<string, Resource> = { products, details, categories, brands, coupons, banners, reviews, orders, customers, inventory };
