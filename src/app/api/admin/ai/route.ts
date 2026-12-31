import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { route, ok, readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { dashboardStats } from "@/lib/services/stats";
import { cancelRestock } from "@/lib/services/checkout";
import { formatMoney } from "@/lib/money";
import { CURRENCY, toMinor } from "@/lib/env";
import { randomToken, slugify } from "@/lib/utils";
import { AI_MODEL_SETTING, getAiConfig, listAvailableGeminiModels } from "@/lib/admin/ai-config";

const bodySchema = z.object({
  message: z.string().trim().min(1, "Vui lòng nhập yêu cầu").max(2000),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) }))
    .max(16)
    .optional(),
});

type ResultItem = { label: string; value: string; hint?: string };
type ActionResult = {
  reply: string;
  mutated?: boolean;
  action?: string;
  href?: string;
  items?: ResultItem[];
  engine: "local" | "gemini";
  model?: string;
  warning?: string;
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  SHIPPING: "Đang giao",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã hủy",
};

const ORDER_FLOW: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function parseMoney(raw: string): number | null {
  const s = raw
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/nghin|ngan/g, "k")
    .replace(/trieu/g, "tr")
    .replace(/dong|₫|vnd|đ/g, "");
  const tr = s.match(/^(\d+(?:[.,]\d+)?)tr$/);
  if (tr) return Math.round(Number(tr[1].replace(",", ".")) * 1_000_000);
  const k = s.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (k) return Math.round(Number(k[1].replace(",", ".")) * 1_000);
  const digits = s.replace(/[.,]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

async function findProductByQuery(query: string) {
  const q = query.trim();
  if (!q) return null;
  const all = await prisma.product.findMany({
    include: {
      variants: { include: { inventory: true }, orderBy: { isDefault: "desc" } },
      category: true,
      brand: true,
      detail: true,
    },
  });
  const nq = norm(q);
  return (
    all.find((p) => p.id === q || p.barcode === q || p.slug === q) ??
    all.find((p) => norm(p.name) === nq) ??
    all.find((p) => norm(p.name).includes(nq) || nq.includes(norm(p.name))) ??
    null
  );
}

function getLocalProductImages(): string[] {
  try {
    const dir = path.join(process.cwd(), "public", "images", "products");
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(jpe?g|png|webp|gif|svg)$/i.test(f))
      .map((f) => `/images/products/${f}`);
  } catch {
    return [];
  }
}

function pickLocalImageForProduct(name: string, category?: string | null): string | null {
  const images = getLocalProductImages();
  if (images.length === 0) return null;
  const hay = norm(`${name} ${category ?? ""}`);
  if (hay.includes("quan") || hay.includes("trouser")) return images.find((i) => i.includes("quan-tay")) ?? images[0];
  if (hay.includes("vay") || hay.includes("skirt")) return images.find((i) => i.includes("chan-vay")) ?? images[0];
  if (hay.includes("tote") || hay.includes("canvas")) return images.find((i) => i.includes("tui-tote")) ?? images[0];
  if (hay.includes("tui") || hay.includes("bag") || hay.includes("da")) return images.find((i) => i.includes("tui-deo-cheo")) ?? images[0];
  if (hay.includes("kinh") || hay.includes("phu kien") || hay.includes("mu")) return images.find((i) => i.includes("kinh-mat")) ?? images[0];
  return images.find((i) => i.includes("ao-thun")) ?? images[0];
}

/* =========================== DB Tool Executor =========================== */
async function executeTool(name: string, args: Record<string, unknown>): Promise<{ data: unknown; mutated?: boolean; href?: string; items?: ResultItem[] }> {
  if (name === "get_dashboard_stats") {
    const days = Math.min(365, Math.max(1, Number(args.days ?? 30)));
    const s = await dashboardStats(days);
    const totalProducts = Object.values(s.products).reduce((a, b) => a + b, 0);
    return {
      href: "/admin",
      data: { ...s, currency: CURRENCY, totalProducts },
      items: [
        { label: "Doanh thu", value: formatMoney(s.revenueMinor, CURRENCY) },
        { label: "Tổng đơn hàng", value: String(s.orders), hint: `${s.pending} chờ xác nhận` },
        { label: "Khách hàng", value: String(s.customers) },
        { label: "Sản phẩm", value: String(totalProducts), hint: `${s.lowStock} sắp hết hàng` },
      ],
    };
  }

  if (name === "query_products") {
    const minPrice = args.minPrice != null ? toMinor(Number(args.minPrice)) : undefined;
    const maxPrice = args.maxPrice != null ? toMinor(Number(args.maxPrice)) : undefined;
    const exactPrice = args.exactPrice != null ? toMinor(Number(args.exactPrice)) : undefined;
    const maxStock = args.maxStock != null ? Number(args.maxStock) : undefined;
    const missingImage = args.missingImage === true;
    const q = typeof args.query === "string" ? args.query.trim() : "";

    const rows = await prisma.product.findMany({
      include: {
        variants: { include: { inventory: true }, take: 1 },
        images: { orderBy: { position: "asc" } },
        category: true,
        brand: true,
        detail: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = rows.filter((p) => {
      if (missingImage && p.images.length > 0) return false;
      if (exactPrice != null && p.priceMinor !== exactPrice) return false;
      if (minPrice != null && (p.priceMinor == null || p.priceMinor < minPrice)) return false;
      if (maxPrice != null && (p.priceMinor == null || p.priceMinor > maxPrice)) return false;
      const stock = p.variants[0]?.inventory?.quantity ?? 0;
      if (maxStock != null && stock > maxStock) return false;
      if (q) {
        const hay = norm(`${p.name} ${p.category?.name ?? ""} ${p.brand?.name ?? ""} ${p.detail?.material ?? ""} ${p.detail?.color ?? ""} ${p.detail?.fit ?? ""}`);
        if (!hay.includes(norm(q))) return false;
      }
      return true;
    });

    return {
      href: "/admin/products",
      data: {
        count: filtered.length,
        products: filtered.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.priceMinor,
          stock: p.variants[0]?.inventory?.quantity ?? 0,
          category: p.category?.name,
          brand: p.brand?.name,
          isActive: p.isActive,
          hasImage: p.images.length > 0,
          imageCount: p.images.length,
          images: p.images.map((im) => im.url),
          detail: p.detail,
        })),
      },
      items: filtered.slice(0, 12).map((p) => ({
        label: p.name,
        value: formatMoney(p.priceMinor, p.currency),
        hint: `Kho: ${p.variants[0]?.inventory?.quantity ?? 0} · ${p.images.length > 0 ? `${p.images.length} ảnh` : "⚠ Thiếu ảnh"} · ${p.category?.name ?? "—"}`,
      })),
    };
  }

  if (name === "list_local_images") {
    const images = getLocalProductImages();
    return {
      href: "/admin/products",
      data: { count: images.length, images },
      items: images.map((url) => ({ label: path.basename(url), value: "Sẵn có", hint: url })),
    };
  }

  if (name === "set_product_image") {
    const product = await findProductByQuery(String(args.product ?? ""));
    if (!product) return { data: { error: `Không tìm thấy sản phẩm "${args.product}"` } };
    const url = String(args.imageUrl ?? "").trim() || pickLocalImageForProduct(product.name, product.category?.name);
    if (!url) return { data: { error: "Không có ảnh khả dụng để gán." } };
    const existing = await prisma.productImage.findFirst({ where: { productId: product.id }, orderBy: { position: "asc" } });
    if (existing) {
      await prisma.productImage.update({ where: { id: existing.id }, data: { url, alt: product.name } });
    } else {
      await prisma.productImage.create({ data: { productId: product.id, url, alt: product.name, position: 0, sourceUrl: "http://localhost:3000" } });
    }
    return {
      mutated: true,
      href: "/admin/products",
      data: { product: product.name, imageUrl: url },
      items: [{ label: product.name, value: "Đã cập nhật ảnh", hint: url }],
    };
  }

  if (name === "fill_missing_images") {
    const missing = await prisma.product.findMany({
      where: { images: { none: {} } },
      include: { category: { select: { name: true } } },
    });
    if (missing.length === 0) {
      return { href: "/admin/products", data: { updated: 0, message: "Tất cả sản phẩm đều đã có ảnh." } };
    }
    const assigned: ResultItem[] = [];
    for (const p of missing) {
      const url = pickLocalImageForProduct(p.name, p.category?.name);
      if (!url) continue;
      await prisma.productImage.create({ data: { productId: p.id, url, alt: p.name, position: 0, sourceUrl: "http://localhost:3000" } });
      assigned.push({ label: p.name, value: path.basename(url), hint: "Đã gán ảnh từ kho nội bộ" });
    }
    return {
      mutated: assigned.length > 0,
      href: "/admin/products",
      data: { updated: assigned.length, assigned },
      items: assigned,
    };
  }

  if (name === "delete_products_without_images") {
    const missing = await prisma.product.findMany({
      where: { images: { none: {} } },
      include: { variants: { select: { id: true } } },
    });
    if (missing.length === 0) {
      return { href: "/admin/products", data: { deleted: 0, archived: 0, message: "Không có sản phẩm nào thiếu ảnh." } };
    }
    let deleted = 0;
    let archived = 0;
    const summary: ResultItem[] = [];
    for (const p of missing) {
      const used = await prisma.orderItem.count({ where: { variant: { productId: p.id } } });
      if (used > 0) {
        await prisma.product.update({ where: { id: p.id }, data: { isActive: false } });
        archived++;
        summary.push({ label: p.name, value: "Đã ẩn", hint: "Đã có trong đơn hàng" });
      } else {
        await prisma.product.delete({ where: { id: p.id } });
        deleted++;
        summary.push({ label: p.name, value: "Đã xóa", hint: "Không có ảnh" });
      }
    }
    return {
      mutated: true,
      href: "/admin/products",
      data: { deleted, archived, total: missing.length },
      items: summary,
    };
  }

  if (name === "manage_category") {
    const action = String(args.action ?? "list");
    if (action === "list") {
      const cats = await prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: { sortOrder: "asc" } });
      return { href: "/admin/categories", data: { cats }, items: cats.map((c) => ({ label: c.name, value: `${c._count.products} SP`, hint: c.slug })) };
    }
    const catName = String(args.name ?? "").trim();
    if (!catName) return { data: { error: "Thiếu tên danh mục" } };
    if (action === "delete") {
      const cats = await prisma.category.findMany();
      const found = cats.find((c) => norm(c.name) === norm(catName) || c.slug === catName);
      if (!found) return { data: { error: `Không tìm thấy danh mục "${catName}"` } };
      await prisma.category.delete({ where: { id: found.id } });
      return { mutated: true, href: "/admin/categories", data: { deleted: found.name } };
    }
    const slug = slugify(catName);
    const saved = await prisma.category.upsert({
      where: { slug },
      create: { name: catName, slug, description: typeof args.description === "string" ? args.description : null, dataStatus: "VERIFIED" },
      update: { name: catName, description: typeof args.description === "string" ? args.description : undefined },
    });
    return { mutated: true, href: "/admin/categories", data: { category: saved }, items: [{ label: saved.name, value: "Đã lưu", hint: saved.slug }] };
  }

  if (name === "create_product") {
    const prodName = String(args.name ?? "").trim();
    if (prodName.length < 2) return { data: { error: "Thiếu tên sản phẩm" } };
    const priceMajor = args.price != null ? Number(args.price) : null;
    const stock = Math.max(0, Math.round(Number(args.stock ?? 10)));

    let categoryId: string | null = null;
    if (typeof args.category === "string" && args.category.trim()) {
      const cats = await prisma.category.findMany();
      const found = cats.find((c) => norm(c.name).includes(norm(String(args.category))) || norm(String(args.category)).includes(norm(c.name)));
      if (found) categoryId = found.id;
      else {
        const created = await prisma.category.create({ data: { name: String(args.category).trim(), slug: slugify(String(args.category)), dataStatus: "VERIFIED" } });
        categoryId = created.id;
      }
    }

    let brandId: string | null = null;
    if (typeof args.brand === "string" && args.brand.trim()) {
      const brands = await prisma.brand.findMany();
      const found = brands.find((b) => norm(b.name).includes(norm(String(args.brand))));
      brandId = found ? found.id : (await prisma.brand.create({ data: { name: String(args.brand).trim(), slug: slugify(String(args.brand)), dataStatus: "VERIFIED" } })).id;
    } else {
      brandId = (await prisma.brand.findFirst())?.id ?? null;
    }

    const sku = `AM-${randomToken(3).toUpperCase()}`;
    const imageUrl = typeof args.imageUrl === "string" && args.imageUrl.trim() ? args.imageUrl.trim() : null;
    const compareAtMajor = args.compareAtPrice != null ? Number(args.compareAtPrice) : null;
    const created = await prisma.product.create({
      data: {
        slug: `${slugify(prodName) || "san-pham"}-${randomToken(2)}`,
        barcode: sku,
        name: prodName,
        description: typeof args.description === "string" ? args.description : `Sản phẩm ${prodName} phong cách tối giản, chất liệu bền đẹp dễ phối mỗi ngày.`,
        ingredients: typeof args.careInstructions === "string" ? args.careInstructions : (typeof args.material === "string" ? args.material : "Chất liệu chọn lọc, giặt nhẹ nước lạnh."),
        quantityLabel: typeof args.sizeLabel === "string" ? args.sizeLabel : "Size S / M / L",
        origins: typeof args.origins === "string" ? args.origins : "Việt Nam",
        categoryId,
        brandId,
        priceMinor: priceMajor == null ? null : toMinor(priceMajor),
        compareAtMinor: compareAtMajor != null && priceMajor != null && compareAtMajor > priceMajor ? toMinor(compareAtMajor) : null,
        currency: CURRENCY,
        priceObservedAt: new Date(),
        priceStore: "Atelier Mode",
        priceSourceUrl: "http://localhost:3000",
        sourceName: "Atelier Mode (AI Admin)",
        sourceUrl: "http://localhost:3000",
        lastSyncedAt: new Date(),
        dataStatus: priceMajor == null ? "UNAVAILABLE" : "VERIFIED",
        isActive: true,
        images: imageUrl ? { create: { url: imageUrl, alt: prodName, position: 0, sourceUrl: "http://localhost:3000" } } : undefined,
        variants: { create: { sku, label: typeof args.sizeLabel === "string" ? args.sizeLabel : "Size S / M / L", isDefault: true, inventory: { create: { quantity: stock } } } },
        detail: {
          create: {
            material: typeof args.material === "string" ? args.material : "Cotton / Linen chọn lọc cao cấp",
            color: typeof args.color === "string" ? args.color : "Trung tính tối giản",
            fit: typeof args.fit === "string" ? args.fit : "Form regular dễ mặc",
            sizeGuide: typeof args.sizeGuide === "string" ? args.sizeGuide : "S (48–56kg) · M (57–66kg) · L (67–76kg)",
            careInstructions: typeof args.careInstructions === "string" ? args.careInstructions : "Giặt nhẹ nước lạnh, lộn trái khi ủi, phơi nơi thoáng mát.",
            styleNotes: typeof args.styleNotes === "string" ? args.styleNotes : "Dễ phối cùng các item trung tính (trắng ngà, be, xám, đen).",
            weight: typeof args.weight === "string" ? args.weight : "240 g",
            season: typeof args.season === "string" ? args.season : "Quanh năm",
            warranty: typeof args.warranty === "string" ? args.warranty : "Đổi size/mẫu miễn phí trong 7 ngày còn nguyên tem mác.",
          },
        },
      },
    });
    return {
      mutated: true,
      href: "/admin/products",
      data: { id: created.id, name: created.name, sku, price: created.priceMinor, stock },
      items: [
        { label: "Sản phẩm", value: created.name, hint: `SKU: ${sku}` },
        { label: "Giá bán", value: formatMoney(created.priceMinor, CURRENCY) },
        { label: "Tồn kho", value: String(stock) },
      ],
    };
  }

  if (name === "update_product") {
    const product = await findProductByQuery(String(args.product ?? ""));
    if (!product) return { data: { error: `Không tìm thấy sản phẩm "${args.product}"` } };
    const patch: Record<string, unknown> = { lastSyncedAt: new Date() };
    if (args.newName) patch.name = String(args.newName);
    if (args.price != null) {
      patch.priceMinor = toMinor(Number(args.price));
      patch.dataStatus = "VERIFIED";
    }
    if (args.isActive != null) patch.isActive = Boolean(args.isActive);
    if (args.description != null) patch.description = String(args.description);

    const updated = await prisma.product.update({ where: { id: product.id }, data: patch });
    if (args.stock != null && product.variants[0]) {
      await prisma.inventory.upsert({
        where: { variantId: product.variants[0].id },
        create: { variantId: product.variants[0].id, quantity: Math.max(0, Math.round(Number(args.stock))) },
        update: { quantity: Math.max(0, Math.round(Number(args.stock))) },
      });
    }
    return {
      mutated: true,
      href: "/admin/products",
      data: { id: updated.id, name: updated.name, price: updated.priceMinor, isActive: updated.isActive, stock: args.stock },
      items: [
        { label: updated.name, value: formatMoney(updated.priceMinor, updated.currency), hint: updated.isActive ? "Đang hiển thị" : "Đã ẩn" },
      ],
    };
  }

  if (name === "update_product_detail") {
    const product = await findProductByQuery(String(args.product ?? ""));
    if (!product) return { data: { error: `Không tìm thấy sản phẩm "${args.product}"` } };
    const patch: Record<string, string | null> = {};
    for (const k of ["material", "color", "fit", "sizeGuide", "careInstructions", "styleNotes", "weight", "season", "warranty"]) {
      if (typeof args[k] === "string") patch[k] = args[k] as string;
    }
    const detail = await prisma.productDetail.upsert({
      where: { productId: product.id },
      create: { productId: product.id, ...patch },
      update: patch,
    });
    return {
      mutated: true,
      href: "/admin/product-details",
      data: { product: product.name, detail },
      items: Object.entries(patch).map(([k, v]) => ({ label: k, value: String(v ?? "—") })),
    };
  }

  if (name === "delete_product") {
    const product = await findProductByQuery(String(args.product ?? ""));
    if (!product) return { data: { error: `Không tìm thấy sản phẩm "${args.product}"` } };
    const used = await prisma.orderItem.count({ where: { variant: { productId: product.id } } });
    if (used > 0) {
      await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
      return { mutated: true, href: "/admin/products", data: { archived: true, name: product.name } };
    }
    await prisma.product.delete({ where: { id: product.id } });
    return { mutated: true, href: "/admin/products", data: { deleted: true, name: product.name } };
  }

  if (name === "query_orders") {
    const status = typeof args.status === "string" && ORDER_STATUS_LABEL[args.status.toUpperCase()] ? args.status.toUpperCase() : undefined;
    const orders = await prisma.order.findMany({ where: status ? { status: status as never } : {}, orderBy: { createdAt: "desc" }, take: 10 });
    return {
      href: "/admin/orders",
      data: { orders },
      items: orders.map((o) => ({
        label: `${o.code} · ${o.fullName}`,
        value: formatMoney(o.totalMinor, o.currency),
        hint: ORDER_STATUS_LABEL[o.status] ?? o.status,
      })),
    };
  }

  if (name === "update_order_status") {
    const code = String(args.code ?? "").toUpperCase();
    const target = String(args.status ?? "").toUpperCase();
    const order = await prisma.order.findUnique({ where: { code }, include: { payment: true } });
    if (!order) return { data: { error: `Không tìm thấy đơn ${code}` } };
    if (!ORDER_FLOW[order.status]?.includes(target)) {
      return { data: { error: `Không thể chuyển ${code} từ ${order.status} sang ${target}` } };
    }
    await prisma.order.update({ where: { id: order.id }, data: { status: target as never } });
    if (target === "CANCELLED") {
      await cancelRestock(order.id);
      if (order.payment && order.payment.status !== "PAID") await prisma.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });
    }
    if (target === "DELIVERED" && order.payment?.method === "COD") {
      await prisma.payment.update({ where: { orderId: order.id }, data: { status: "PAID" } });
    }
    return { mutated: true, href: "/admin/orders", data: { code, from: order.status, to: target } };
  }

  if (name === "manage_coupon") {
    const action = String(args.action ?? "list");
    if (action === "list") {
      const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
      return {
        href: "/admin/coupons",
        data: { coupons },
        items: coupons.map((c) => ({
          label: c.code,
          value: c.type === "PERCENT" ? `-${c.value}%` : `-${formatMoney(c.value, CURRENCY)}`,
          hint: `${c.isActive ? "Đang bật" : "Đã tắt"} · dùng ${c.usedCount}${c.maxUses ? `/${c.maxUses}` : ""}`,
        })),
      };
    }
    const code = String(args.code ?? "").toUpperCase();
    if (!code) return { data: { error: "Thiếu mã giảm giá" } };
    if (action === "toggle") {
      const active = Boolean(args.isActive);
      const found = await prisma.coupon.findUnique({ where: { code } });
      if (!found) return { data: { error: `Không tìm thấy mã ${code}` } };
      await prisma.coupon.update({ where: { id: found.id }, data: { isActive: active } });
      return { mutated: true, href: "/admin/coupons", data: { code, isActive: active } };
    }
    const type = String(args.type ?? "PERCENT").toUpperCase() === "FIXED" ? "FIXED" : "PERCENT";
    const value = Number(args.value ?? 10);
    const minSub = Number(args.minSubtotal ?? 0);
    const saved = await prisma.coupon.upsert({
      where: { code },
      create: { code, type, value: type === "PERCENT" ? Math.round(value) : toMinor(value), minSubtotal: toMinor(minSub), isActive: true },
      update: { type, value: type === "PERCENT" ? Math.round(value) : toMinor(value), minSubtotal: toMinor(minSub), isActive: true },
    });
    return { mutated: true, href: "/admin/coupons", data: { coupon: saved } };
  }

  return { data: { error: `Unknown tool: ${name}` } };
}

/* =========================== Gemini Function Calling =========================== */
const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "get_dashboard_stats",
        description: "Lấy thống kê doanh thu, đơn hàng, khách hàng, sản phẩm sắp hết hàng và top bán chạy.",
        parameters: { type: "OBJECT", properties: { days: { type: "NUMBER", description: "Số ngày thống kê (mặc định 30)" } } },
      },
      {
        name: "query_products",
        description: "Tìm kiếm và lọc sản phẩm theo giá, tồn kho tối đa, thiếu ảnh (missingImage=true), tên, danh mục, chất liệu, màu sắc. Luôn trả về hasImage, imageCount, images.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "Từ khóa tên/màu/chất liệu/danh mục" },
            exactPrice: { type: "NUMBER", description: "Lọc giá bằng đúng số tiền VNĐ (vd 290000)" },
            minPrice: { type: "NUMBER", description: "Giá tối thiểu VNĐ" },
            maxPrice: { type: "NUMBER", description: "Giá tối đa VNĐ" },
            maxStock: { type: "NUMBER", description: "Tồn kho tối đa (vd 5 để tìm sắp hết hàng)" },
            missingImage: { type: "BOOLEAN", description: "true để chỉ lấy sản phẩm chưa có ảnh" },
          },
        },
      },
      {
        name: "list_local_images",
        description: "Liệt kê tất cả file ảnh sản phẩm thực tế có sẵn trong public/images/products/.",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "set_product_image",
        description: "Gán hoặc cập nhật đường dẫn ảnh (URL https://... hoặc /images/products/...) cho một sản phẩm trong bảng ProductImage.",
        parameters: {
          type: "OBJECT",
          properties: {
            product: { type: "STRING", description: "Tên hoặc SKU sản phẩm" },
            imageUrl: { type: "STRING", description: "Đường dẫn ảnh. Để trống để tự chọn ảnh phù hợp từ kho nội bộ." },
          },
          required: ["product"],
        },
      },
      {
        name: "fill_missing_images",
        description: "Tự động gán ảnh phù hợp từ kho nội bộ public/images/products/ cho tất cả các sản phẩm đang thiếu ảnh.",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "delete_products_without_images",
        description: "Xóa tất cả sản phẩm không có ảnh (hoặc ẩn nếu sản phẩm đã từng có trong đơn hàng).",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "manage_category",
        description: "Xem danh sách, thêm hoặc xóa danh mục sản phẩm.",
        parameters: {
          type: "OBJECT",
          properties: {
            action: { type: "STRING", description: "list | upsert | delete" },
            name: { type: "STRING" },
            description: { type: "STRING" },
          },
          required: ["action"],
        },
      },
      {
        name: "create_product",
        description: "Thêm sản phẩm mới ĐẦY ĐỦ THÔNG TIN (kèm ProductDetail: chất liệu, màu sắc, phom dáng, sizeGuide, bảo quản, phối đồ, trọng lượng, mùa, bảo hành) vào database. Tự động điền dữ liệu hợp lý nếu Admin không nói rõ.",
        parameters: {
          type: "OBJECT",
          properties: {
            name: { type: "STRING" },
            price: { type: "NUMBER", description: "Giá bán VNĐ (vd 450000)" },
            compareAtPrice: { type: "NUMBER", description: "Giá gốc gạch ngang VNĐ nếu đang khuyến mãi" },
            stock: { type: "NUMBER" },
            category: { type: "STRING" },
            brand: { type: "STRING" },
            sizeLabel: { type: "STRING", description: "vd: Size S / M / L / XL hoặc Freesize" },
            origins: { type: "STRING", description: "vd: Việt Nam" },
            description: { type: "STRING" },
            material: { type: "STRING" },
            color: { type: "STRING" },
            fit: { type: "STRING" },
            sizeGuide: { type: "STRING" },
            careInstructions: { type: "STRING" },
            styleNotes: { type: "STRING" },
            weight: { type: "STRING" },
            season: { type: "STRING" },
            warranty: { type: "STRING" },
          },
          required: ["name", "price", "stock"],
        },
      },
      {
        name: "update_product",
        description: "Cập nhật giá, tồn kho, tên, mô tả hoặc trạng thái ẩn/hiện của sản phẩm.",
        parameters: {
          type: "OBJECT",
          properties: {
            product: { type: "STRING", description: "Tên hoặc SKU sản phẩm" },
            newName: { type: "STRING" },
            price: { type: "NUMBER" },
            stock: { type: "NUMBER" },
            isActive: { type: "BOOLEAN" },
            description: { type: "STRING" },
          },
          required: ["product"],
        },
      },
      {
        name: "update_product_detail",
        description: "Cập nhật bảng chi tiết sản phẩm (ProductDetail: chất liệu, màu sắc, phom dáng, hướng dẫn chọn size, bảo quản, phối đồ, trọng lượng, mùa, bảo hành).",
        parameters: {
          type: "OBJECT",
          properties: {
            product: { type: "STRING" },
            material: { type: "STRING" },
            color: { type: "STRING" },
            fit: { type: "STRING" },
            sizeGuide: { type: "STRING" },
            careInstructions: { type: "STRING" },
            styleNotes: { type: "STRING" },
            weight: { type: "STRING" },
            season: { type: "STRING" },
            warranty: { type: "STRING" },
          },
          required: ["product"],
        },
      },
      {
        name: "delete_product",
        description: "Xóa hoặc ẩn (nếu đã có đơn hàng) một sản phẩm.",
        parameters: { type: "OBJECT", properties: { product: { type: "STRING" } }, required: ["product"] },
      },
      {
        name: "query_orders",
        description: "Lấy danh sách đơn hàng, có thể lọc theo trạng thái.",
        parameters: { type: "OBJECT", properties: { status: { type: "STRING", description: "PENDING | CONFIRMED | SHIPPING | DELIVERED | CANCELLED" } } },
      },
      {
        name: "update_order_status",
        description: "Chuyển trạng thái đơn hàng.",
        parameters: {
          type: "OBJECT",
          properties: { code: { type: "STRING" }, status: { type: "STRING", description: "CONFIRMED | SHIPPING | DELIVERED | CANCELLED" } },
          required: ["code", "status"],
        },
      },
      {
        name: "manage_coupon",
        description: "Xem danh sách, tạo/cập nhật hoặc bật/tắt mã giảm giá.",
        parameters: {
          type: "OBJECT",
          properties: {
            action: { type: "STRING", description: "list | upsert | toggle" },
            code: { type: "STRING" },
            type: { type: "STRING", description: "PERCENT | FIXED" },
            value: { type: "NUMBER" },
            minSubtotal: { type: "NUMBER" },
            isActive: { type: "BOOLEAN" },
          },
          required: ["action"],
        },
      },
    ],
  },
];

async function runWithGemini(
  apiKey: string,
  model: string,
  message: string,
  history: { role: "user" | "assistant"; text: string }[] = [],
): Promise<ActionResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents: Array<Record<string, unknown>> = [
    ...history.slice(-8).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.text }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  const systemInstruction = {
    parts: [
      {
        text:
          "Bạn là AI Admin Copilot tự động hóa hoàn toàn của cửa hàng thời trang tối giản Atelier Mode (VNĐ). " +
          "DATABASE CÓ ĐẦY ĐỦ BẢNG: Product, ProductDetail, ProductImage, ProductVariant, Inventory, Category, Brand, Order, Coupon, Review, Banner, User. " +
          "BẠN CÓ TOÀN QUYỀN TRUY CẬP ẢNH SẢN PHẨM qua các tool: query_products (có missingImage/images), list_local_images, set_product_image, fill_missing_images, delete_products_without_images. " +
          "CHỈ CÓ 1 GIỚI HẠN DUY NHẤT: bạn không tự vẽ/tạo ra file ảnh mới từ AI tạo ảnh (nhưng có thể gán ảnh từ kho nội bộ public/images/products/ hoặc gán URL ảnh admin đưa, và xóa sản phẩm thiếu ảnh). Hãy nói rõ sự thật này nếu admin yêu cầu tạo ảnh mới hoàn toàn. " +
          "NGUYÊN TẮC TỰ ĐỘNG HÓA: Khi Admin yêu cầu thêm sản phẩm/danh mục/mã giảm giá mà không cung cấp đủ trường, TUYỆT ĐỐI KHÔNG hỏi lại bắt Admin điền từng trường — hãy chủ động điền đầy đủ thông tin tiếng Việt chuyên nghiệp (kèm toàn bộ ProductDetail) và gọi tool lưu thẳng vào database ngay trong lượt này!",
      },
    ],
  };

  let mutated = false;
  let lastHref: string | undefined;
  let lastItems: ResultItem[] | undefined;

  for (let turn = 0; turn < 4; turn++) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction, contents, tools: GEMINI_TOOLS }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 200)}`);
    }
    const json = await res.json();
    const parts: Array<{ text?: string; functionCall?: { name: string; args?: Record<string, unknown> } }> =
      json?.candidates?.[0]?.content?.parts ?? [];
    const calls = parts.filter((p) => p.functionCall);

    if (calls.length === 0) {
      const reply = parts.map((p) => p.text ?? "").join("").trim() || "Đã hoàn tất yêu cầu.";
      return { engine: "gemini", model, reply, mutated, href: lastHref, items: lastItems };
    }

    contents.push({ role: "model", parts });
    const fnResponses: Array<Record<string, unknown>> = [];
    for (const c of calls) {
      const fc = c.functionCall!;
      const result = await executeTool(fc.name, fc.args ?? {});
      if (result.mutated) mutated = true;
      if (result.href) lastHref = result.href;
      if (result.items && result.items.length > 0) lastItems = result.items;
      fnResponses.push({
        functionResponse: { name: fc.name, response: { result: result.data } },
      });
    }
    contents.push({ role: "user", parts: fnResponses });
  }

  return { engine: "gemini", model, reply: "Đã xử lý xong các thao tác trên database.", mutated, href: lastHref, items: lastItems };
}

/* =========================== Smart Local Fallback =========================== */
async function handleLocalCommand(msg: string): Promise<ActionResult> {
  const n = norm(msg);

  // 0. Chào hỏi tự nhiên
  if (/^(hello|hi|hey|chao|xin chao|alo|helo)\b/.test(n)) {
    return {
      engine: "local",
      reply:
        "Chào Admin! Tôi sẵn sàng hỗ trợ quản lý cửa hàng **Atelier Mode**.\nBạn có thể hỏi nhanh:\n" +
        "• `Thống kê doanh thu`\n" +
        "• `Sản phẩm có giá bằng 290 nghìn`\n" +
        "• `Sản phẩm sắp hết hàng`\n" +
        "• `Đơn hàng chờ xác nhận`",
    };
  }

  // 1. Trợ giúp
  if (/^(giup|help|huong dan|lenh|ban lam duoc gi|\?)/.test(n)) {
    return {
      engine: "local",
      reply:
        "Tôi đang chạy ở chế độ **Smart DB** (không cần API key). Bạn có thể bấm biểu tượng **⚙️** ở góc trên phải để gắn **Gemini API Key** và trò chuyện tự nhiên hoàn toàn.\n\nVí dụ lệnh trực tiếp:\n" +
        "• `Thống kê các sản phẩm có giá bằng 290 nghìn`\n" +
        "• `Sản phẩm giá dưới 500k` / `giá trên 600k`\n" +
        "• `Thống kê doanh thu & tồn kho` / `Sản phẩm sắp hết hàng`\n" +
        "• `Thêm sản phẩm Áo khoác kaki giá 890k kho 15 danh mục Áo`\n" +
        "• `Cập nhật giá Áo thun thành 320000`\n" +
        "• `Cập nhật kho kính mát thành 30` / `Tăng kho kính mát thêm 10`\n" +
        "• `Xác nhận đơn AM-2026-0002` / `Hủy đơn ...`\n" +
        "• `Tạo mã SALE15 giảm 15% đơn tối thiểu 400k`",
    };
  }

  // 2. Lọc / thống kê sản phẩm theo GIÁ (giá bằng / dưới / trên / từ...đến...)
  const eqPrice = msg.match(/giá\s*(?:bằng|=|là|đúng)\s*([\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đồng|₫|vnd|đ)?)/i);
  if (eqPrice) {
    const val = parseMoney(eqPrice[1]);
    if (val != null) {
      const res = await executeTool("query_products", { exactPrice: val });
      const count = res.items?.length ?? 0;
      return {
        engine: "local",
        href: res.href,
        items: res.items,
        reply:
          count > 0
            ? `Tìm thấy **${count} sản phẩm** có giá đúng **${formatMoney(val, CURRENCY)}**:`
            : `Không có sản phẩm nào có giá bằng **${formatMoney(val, CURRENCY)}**.`,
      };
    }
  }

  const ltPrice = msg.match(/giá\s*(?:dưới|nhỏ hơn|<=|<)\s*([\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đồng|₫|vnd|đ)?)/i);
  if (ltPrice) {
    const val = parseMoney(ltPrice[1]);
    if (val != null) {
      const res = await executeTool("query_products", { maxPrice: val });
      return {
        engine: "local",
        href: res.href,
        items: res.items,
        reply: `Tìm thấy **${res.items?.length ?? 0} sản phẩm** có giá từ **${formatMoney(val, CURRENCY)}** trở xuống:`,
      };
    }
  }

  const gtPrice = msg.match(/giá\s*(?:trên|lớn hơn|>=|>)\s*([\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đồng|₫|vnd|đ)?)/i);
  if (gtPrice) {
    const val = parseMoney(gtPrice[1]);
    if (val != null) {
      const res = await executeTool("query_products", { minPrice: val });
      return {
        engine: "local",
        href: res.href,
        items: res.items,
        reply: `Tìm thấy **${res.items?.length ?? 0} sản phẩm** có giá từ **${formatMoney(val, CURRENCY)}** trở lên:`,
      };
    }
  }

  // 3. Thêm sản phẩm mới
  const addProdMatch = msg.match(/(?:thêm|tạo)\s+sản\s+phẩm\s+(.+)/i);
  if (addProdMatch) {
    const rest = addProdMatch[1].trim();
    const priceMatch = rest.match(/giá\s+([\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đ|vnd|₫)?)/i);
    const stockMatch = rest.match(/(?:kho|tồn(?:\s*kho)?|số\s*lượng)\s+(\d+)/i);
    const catMatch = rest.match(/danh\s+mục\s+([^,;]+?)(?=\s+(?:giá|kho|tồn|thương\s+hiệu|mô\s+tả)|$)/i);
    const name = rest
      .replace(/giá\s+[\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đ|vnd|₫)?/i, "")
      .replace(/(?:kho|tồn(?:\s*kho)?|số\s*lượng)\s+\d+/i, "")
      .replace(/danh\s+mục\s+[^,;]+?(?=\s+(?:giá|kho|tồn|thương\s+hiệu|mô\s+tả)|$)/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const res = await executeTool("create_product", {
      name,
      price: priceMatch ? parseMoney(priceMatch[1]) : undefined,
      stock: stockMatch ? Number(stockMatch[1]) : 10,
      category: catMatch ? catMatch[1].trim() : undefined,
    });
    return { engine: "local", mutated: res.mutated, href: res.href, items: res.items, reply: `Đã thêm sản phẩm **${name}** trực tiếp vào database.` };
  }

  // 4. Cập nhật giá / kho
  const priceUpdate = msg.match(/(?:cập\s+nhật|đổi|sửa|đặt)\s+giá(?:\s+sản\s+phẩm)?\s+(.+?)\s+(?:thành|lên|xuống|=|:)\s*([\d.,]+\s*(?:nghìn|ngàn|triệu|k|tr|đ|vnd|₫)?)/i);
  if (priceUpdate) {
    const val = parseMoney(priceUpdate[2]);
    if (val != null) {
      const res = await executeTool("update_product", { product: priceUpdate[1], price: val });
      const err = (res.data as { error?: string }).error;
      return { engine: "local", mutated: res.mutated, href: res.href, items: res.items, reply: err ?? `Đã cập nhật giá thành **${formatMoney(val, CURRENCY)}**.` };
    }
  }

  const stockSet = msg.match(/(?:cập\s+nhật|đổi|sửa|đặt)\s+(?:tồn\s+)?kho(?:\s+sản\s+phẩm)?\s+(.+?)\s+(?:thành|=|:)\s*(\d+)/i);
  if (stockSet) {
    const res = await executeTool("update_product", { product: stockSet[1], stock: Number(stockSet[2]) });
    const err = (res.data as { error?: string }).error;
    return { engine: "local", mutated: res.mutated, href: res.href, items: res.items, reply: err ?? `Đã cập nhật tồn kho thành **${stockSet[2]}**.` };
  }

  // 5. Đơn hàng / Mã giảm giá / Tồn kho / Thống kê
  const orderCmd = msg.match(/(xác\s+nhận|giao|hoàn\s+tất|hủy)\s+đơn(?:\s+hàng)?\s+([A-Za-z0-9-]+)/i);
  if (orderCmd) {
    const verb = norm(orderCmd[1]);
    const status = verb === "xac nhan" ? "CONFIRMED" : verb === "giao" ? "SHIPPING" : verb === "hoan tat" ? "DELIVERED" : "CANCELLED";
    const res = await executeTool("update_order_status", { code: orderCmd[2], status });
    const err = (res.data as { error?: string }).error;
    return { engine: "local", mutated: res.mutated, href: res.href, reply: err ?? `Đã chuyển đơn **${orderCmd[2].toUpperCase()}** sang **${ORDER_STATUS_LABEL[status]}**.` };
  }

  if (n.includes("thieu anh") || n.includes("khong co anh")) {
    if (n.includes("xoa")) {
      const res = await executeTool("delete_products_without_images", {});
      return { engine: "local", mutated: res.mutated, href: res.href, items: res.items, reply: "Đã xử lý các sản phẩm không có ảnh:" };
    }
    if (n.includes("them") || n.includes("gan") || n.includes("cap nhat")) {
      const res = await executeTool("fill_missing_images", {});
      return { engine: "local", mutated: res.mutated, href: res.href, items: res.items, reply: "Đã tự động gán ảnh từ kho nội bộ cho các sản phẩm thiếu ảnh:" };
    }
    const res = await executeTool("query_products", { missingImage: true });
    return { engine: "local", href: res.href, items: res.items, reply: `Tìm thấy **${res.items?.length ?? 0} sản phẩm** chưa có ảnh:` };
  }

  if (n.includes("sap het") || n.includes("ton kho") || n.includes("het hang")) {
    const res = await executeTool("query_products", { maxStock: 5 });
    return { engine: "local", href: "/admin/inventory", items: res.items, reply: `Có **${res.items?.length ?? 0} sản phẩm** sắp hết hàng (tồn ≤ 5):` };
  }
  if (n.includes("don hang") || n.includes("cho xac nhan")) {
    const res = await executeTool("query_orders", { status: n.includes("cho xac nhan") ? "PENDING" : undefined });
    return { engine: "local", href: res.href, items: res.items, reply: `Danh sách **${res.items?.length ?? 0} đơn hàng**:` };
  }
  if (n.includes("ma giam gia") || n.includes("coupon")) {
    const res = await executeTool("manage_coupon", { action: "list" });
    return { engine: "local", href: res.href, items: res.items, reply: `Hiện có **${res.items?.length ?? 0} mã giảm giá**:` };
  }
  if (n.includes("thong ke") || n.includes("bao cao") || n.includes("doanh thu") || n.includes("tong quan")) {
    const res = await executeTool("get_dashboard_stats", { days: 30 });
    return { engine: "local", href: res.href, items: res.items, reply: "Báo cáo **30 ngày gần nhất** từ cơ sở dữ liệu thực:" };
  }
  if (n.includes("san pham")) {
    const res = await executeTool("query_products", {});
    return { engine: "local", href: res.href, items: res.items, reply: `Hiện có **${res.items?.length ?? 0} sản phẩm**:` };
  }

  return {
    engine: "local",
    reply:
      "Chưa gắn **Gemini API Key**, nên tôi chỉ hiểu một số lệnh cơ bản. Bấm biểu tượng **⚙️** ở góc trên phải khung chat để dán API key và trò chuyện tự nhiên nhé, hoặc gõ **\"Giúp\"** để xem danh sách lệnh.",
  };
}

export const POST = route(async (req: Request) => {
  await requireAdmin();
  const { message, history } = bodySchema.parse(await readJson(req));
  const cfg = await getAiConfig();

  if (cfg.apiKey) {
    // Thử model đang cấu hình; nếu 404 / deprecated thì tự động tìm model khả dụng qua ListModels.
    const tried = new Set<string>();
    const candidates = [cfg.model];
    let lastError = "";

    for (let i = 0; i < candidates.length && i < 3; i++) {
      const m = candidates[i];
      if (!m || tried.has(m)) continue;
      tried.add(m);
      try {
        const result = await runWithGemini(cfg.apiKey, m, message, history);
        // Nếu tự chuyển sang model mới chạy thành công thì lưu luôn vào DB để lần sau không bị delay.
        if (m !== cfg.model) {
          await prisma.setting.upsert({
            where: { key: AI_MODEL_SETTING },
            create: { key: AI_MODEL_SETTING, value: m },
            update: { value: m },
          });
        }
        return ok(result);
      } catch (e) {
        lastError = e instanceof Error ? e.message : "unknown";
        if (lastError.includes("404") || lastError.toLowerCase().includes("no longer available")) {
          const available = await listAvailableGeminiModels(cfg.apiKey);
          for (const item of available) {
            if (!tried.has(item.id) && !candidates.includes(item.id)) candidates.push(item.id);
          }
          continue;
        }
        break;
      }
    }

    const fallback = await handleLocalCommand(message);
    return ok({
      ...fallback,
      warning: `Gemini API chưa gọi được (${lastError}). Đã tự chuyển sang chế độ Smart DB.`,
    });
  }

  return ok(await handleLocalCommand(message));
});
