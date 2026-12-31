import { cookies } from "next/headers";
import { prisma } from "../db";
import { ApiError } from "../http";
import { getSession } from "../auth/session";
import { baseWhere } from "./catalog";
import { CURRENCY } from "../env";
import { computeTotals, evaluateCoupon } from "../pricing";

export const CART_COOKIE = "al_cart";

export type CartLine = {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantLabel: string;
  image: string | null;
  unitMinor: number | null;
  quantity: number;
  stock: number;
  lineMinor: number;
  problem: string | null;
};

export type CartView = {
  id: string | null;
  currency: string;
  lines: CartLine[];
  itemCount: number;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  coupon: { code: string } | null;
  couponMessage: string | null;
  freeShippingOverMinor: number;
};

const cartInclude = {
  coupon: true,
  items: {
    orderBy: { id: "asc" as const },
    include: {
      variant: {
        include: {
          inventory: true,
          product: { include: { images: { orderBy: { position: "asc" as const }, take: 1 } } },
        },
      },
    },
  },
};

// Xác định giỏ hàng hiện tại: ưu tiên giỏ của người dùng đăng nhập, sau đó giỏ khách (cookie).
export async function resolveCartId(create: boolean): Promise<string | null> {
  const session = await getSession();
  const jar = await cookies();
  const cookieId = jar.get(CART_COOKIE)?.value;

  if (session) {
    let cart = await prisma.cart.findFirst({ where: { userId: session.userId }, orderBy: { updatedAt: "desc" } });
    if (cookieId) {
      const guest = await prisma.cart.findFirst({ where: { id: cookieId, userId: null } });
      if (guest) {
        if (!cart) cart = await prisma.cart.update({ where: { id: guest.id }, data: { userId: session.userId } });
        else await mergeCarts(guest.id, cart.id);
      }
      jar.delete(CART_COOKIE);
    }
    if (!cart && create) cart = await prisma.cart.create({ data: { userId: session.userId } });
    return cart?.id ?? null;
  }

  if (cookieId) {
    const guest = await prisma.cart.findFirst({ where: { id: cookieId, userId: null }, select: { id: true } });
    if (guest) return guest.id;
  }
  if (!create) return null;
  const cart = await prisma.cart.create({ data: {} });
  jar.set(CART_COOKIE, cart.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart.id;
}

export async function mergeCarts(fromId: string, intoId: string) {
  if (fromId === intoId) return;
  await prisma.$transaction(async (tx) => {
    const items = await tx.cartItem.findMany({ where: { cartId: fromId } });
    for (const it of items) {
      await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId: intoId, variantId: it.variantId } },
        create: { cartId: intoId, variantId: it.variantId, quantity: Math.min(99, it.quantity) },
        update: { quantity: { increment: it.quantity } },
      });
    }
    await tx.cart.delete({ where: { id: fromId } });
  });
}

export async function viewCart(cartId: string | null): Promise<CartView> {
  const empty: CartView = {
    id: null, currency: CURRENCY, lines: [], itemCount: 0, subtotalMinor: 0, discountMinor: 0,
    shippingMinor: 0, totalMinor: 0, coupon: null, couponMessage: null, freeShippingOverMinor: (await import("../env")).SHIPPING.freeOverMinor,
  };
  if (!cartId) return empty;
  const cart = await prisma.cart.findUnique({ where: { id: cartId }, include: cartInclude });
  if (!cart) return empty;

  const visible = new Set(
    (await prisma.product.findMany({
      where: { ...baseWhere(), id: { in: cart.items.map((i) => i.variant.productId) } },
      select: { id: true },
    })).map((p) => p.id),
  );

  const lines: CartLine[] = cart.items.map((i) => {
    const p = i.variant.product;
    const stock = i.variant.inventory?.quantity ?? 0;
    let problem: string | null = null;
    if (!visible.has(p.id)) problem = "Sản phẩm không còn được bán";
    else if (p.priceMinor == null) problem = "Sản phẩm chưa có giá";
    else if (stock <= 0) problem = "Hết hàng";
    else if (i.quantity > stock) problem = `Chỉ còn ${stock} sản phẩm`;
    return {
      id: i.id, variantId: i.variantId, productId: p.id, slug: p.slug, name: p.name,
      variantLabel: i.variant.label, image: p.images[0]?.url ?? null, unitMinor: p.priceMinor,
      quantity: i.quantity, stock, lineMinor: (p.priceMinor ?? 0) * i.quantity, problem,
    };
  });

  const subtotal = lines.filter((l) => !l.problem || l.problem.startsWith("Chỉ còn")).reduce((s, l) => s + l.lineMinor, 0);
  let discount = 0;
  let couponMessage: string | null = null;
  if (cart.coupon) {
    const r = evaluateCoupon(cart.coupon, subtotal);
    if (r.ok) discount = r.discountMinor;
    else couponMessage = r.reason;
  }
  const totals = computeTotals(subtotal, discount, "standard");
  return {
    id: cart.id, currency: CURRENCY, lines, itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    ...totals, coupon: cart.coupon && !couponMessage ? { code: cart.coupon.code } : null, couponMessage,
    freeShippingOverMinor: (await import("../env")).SHIPPING.freeOverMinor,
  };
}

async function variantForSale(variantId: string) {
  const v = await prisma.productVariant.findUnique({ where: { id: variantId }, include: { inventory: true, product: true } });
  if (!v) throw new ApiError(404, "Không tìm thấy sản phẩm");
  const visible = await prisma.product.count({ where: { ...baseWhere(), id: v.productId } });
  if (!visible) throw new ApiError(404, "Sản phẩm không còn được bán");
  if (v.product.priceMinor == null) throw new ApiError(422, "Sản phẩm chưa có giá xác thực nên chưa thể mua");
  return v;
}

export async function addItem(cartId: string, variantId: string, quantity: number) {
  const v = await variantForSale(variantId);
  const stock = v.inventory?.quantity ?? 0;
  const existing = await prisma.cartItem.findUnique({ where: { cartId_variantId: { cartId, variantId } } });
  const next = (existing?.quantity ?? 0) + quantity;
  if (stock <= 0) throw new ApiError(409, "Sản phẩm đã hết hàng");
  if (next > stock) throw new ApiError(409, `Chỉ còn ${stock} sản phẩm trong kho`);
  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    create: { cartId, variantId, quantity },
    update: { quantity: next },
  });
  await prisma.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
}

export async function updateItem(cartId: string, itemId: string, quantity: number) {
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId }, include: { variant: { include: { inventory: true } } } });
  if (!item) throw new ApiError(404, "Không tìm thấy mục trong giỏ");
  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
    return;
  }
  const stock = item.variant.inventory?.quantity ?? 0;
  if (quantity > stock) throw new ApiError(409, `Chỉ còn ${stock} sản phẩm trong kho`);
  await prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
}

export async function applyCoupon(cartId: string, code: string) {
  const coupon = await prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!coupon) throw new ApiError(404, "Mã giảm giá không tồn tại");
  const view = await viewCart(cartId);
  const r = evaluateCoupon(coupon, view.subtotalMinor);
  if (!r.ok) throw new ApiError(422, r.reason);
  await prisma.cart.update({ where: { id: cartId }, data: { couponId: coupon.id } });
}

export async function removeCoupon(cartId: string) {
  await prisma.cart.update({ where: { id: cartId }, data: { couponId: null } });
}
