import { prisma } from "../db";
import { ApiError } from "../http";
import { orderCode, randomToken } from "../utils";
import { computeTotals, evaluateCoupon, type ShippingMethod } from "../pricing";
import { baseWhere } from "./catalog";
import { CURRENCY } from "../env";

export type CheckoutInput = {
  email: string; fullName: string; phone: string; line1: string; line2?: string; city: string;
  postcode?: string; country: string; shippingMethod: ShippingMethod; paymentMethod: "COD"; note?: string;
};

export async function placeOrder(cartId: string, userId: string | null, input: CheckoutInput) {
  return prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { id: cartId },
      include: {
        coupon: true,
        items: { include: { variant: { include: { inventory: true, product: { include: { images: { orderBy: { position: "asc" }, take: 1 } } } } } } },
      },
    });
    if (!cart || cart.items.length === 0) throw new ApiError(422, "Giỏ hàng đang trống");

    const visibleIds = new Set(
      (await tx.product.findMany({ where: { ...baseWhere(), id: { in: cart.items.map((i) => i.variant.productId) } }, select: { id: true } })).map((p) => p.id),
    );

    let subtotal = 0;
    let isDemo = false;
    for (const it of cart.items) {
      const p = it.variant.product;
      if (!visibleIds.has(p.id)) throw new ApiError(409, `"${p.name}" không còn được bán. Vui lòng xóa khỏi giỏ.`);
      if (p.priceMinor == null) throw new ApiError(409, `"${p.name}" chưa có giá xác thực.`);
      const stock = it.variant.inventory?.quantity ?? 0;
      if (it.quantity > stock) throw new ApiError(409, `"${p.name}" chỉ còn ${stock} sản phẩm.`);
      subtotal += p.priceMinor * it.quantity;
      if (p.dataStatus === "DEMO") isDemo = true;
    }

    let discount = 0;
    let couponId: string | null = null;
    if (cart.coupon) {
      const r = evaluateCoupon(cart.coupon, subtotal);
      if (!r.ok) throw new ApiError(422, r.reason);
      discount = r.discountMinor;
      couponId = cart.coupon.id;
      // Tăng lượt dùng có điều kiện để tránh vượt maxUses khi đặt hàng đồng thời.
      if (cart.coupon.maxUses != null) {
        const claimed = await tx.coupon.updateMany({
          where: { id: cart.coupon.id, usedCount: { lt: cart.coupon.maxUses } },
          data: { usedCount: { increment: 1 } },
        });
        if (claimed.count === 0) throw new ApiError(422, "Mã giảm giá đã hết lượt sử dụng");
      } else {
        await tx.coupon.update({
          where: { id: cart.coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }
    }

    // Trừ tồn kho nguyên tử.
    for (const it of cart.items) {
      const done = await tx.inventory.updateMany({
        where: { variantId: it.variantId, quantity: { gte: it.quantity } },
        data: { quantity: { decrement: it.quantity } },
      });
      if (done.count === 0) throw new ApiError(409, `"${it.variant.product.name}" vừa hết hàng. Vui lòng cập nhật giỏ.`);
    }

    const totals = computeTotals(subtotal, discount, input.shippingMethod);
    const order = await tx.order.create({
      data: {
        code: orderCode(),
        accessToken: randomToken(),
        userId,
        email: input.email,
        fullName: input.fullName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 || null,
        city: input.city,
        postcode: input.postcode || null,
        country: input.country,
        shippingMethod: input.shippingMethod,
        currency: CURRENCY,
        ...totals,
        couponId,
        note: input.note || null,
        isDemo,
        items: {
          create: cart.items.map((it) => ({
            variantId: it.variantId,
            productName: it.variant.product.name,
            variantLabel: it.variant.label,
            sku: it.variant.sku,
            imageUrl: it.variant.product.images[0]?.url ?? null,
            unitMinor: it.variant.product.priceMinor!,
            quantity: it.quantity,
          })),
        },
        payment: { create: { method: "COD", status: "PENDING", amountMinor: totals.totalMinor, currency: CURRENCY } },
      },
    });

    await tx.cartItem.deleteMany({ where: { cartId } });
    await tx.cart.update({ where: { id: cartId }, data: { couponId: null } });
    return { code: order.code, accessToken: order.accessToken };
  });
}

export async function cancelRestock(orderId: string) {
  const items = await prisma.orderItem.findMany({ where: { orderId, variantId: { not: null } } });
  for (const it of items) {
    await prisma.inventory.updateMany({ where: { variantId: it.variantId! }, data: { quantity: { increment: it.quantity } } });
  }
}
