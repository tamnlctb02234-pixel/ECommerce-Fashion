import { SHIPPING } from "./env";

export type ShippingMethod = "standard" | "express";

export function shippingFee(subtotalMinor: number, method: ShippingMethod): number {
  if (subtotalMinor <= 0) return 0;
  if (method === "express") return SHIPPING.expressFeeMinor;
  return subtotalMinor >= SHIPPING.freeOverMinor ? 0 : SHIPPING.standardFeeMinor;
}

export type CouponLike = {
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minSubtotal: number;
  maxUses: number | null;
  usedCount: number;
  startsAt: Date | null;
  expiresAt: Date | null;
  isActive: boolean;
};

export type CouponCheck = { ok: true; discountMinor: number } | { ok: false; reason: string };

export function evaluateCoupon(c: CouponLike, subtotalMinor: number, now = new Date()): CouponCheck {
  if (!c.isActive) return { ok: false, reason: "Mã giảm giá không còn hiệu lực" };
  if (c.startsAt && now < c.startsAt) return { ok: false, reason: "Mã giảm giá chưa đến thời gian áp dụng" };
  if (c.expiresAt && now > c.expiresAt) return { ok: false, reason: "Mã giảm giá đã hết hạn" };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { ok: false, reason: "Mã giảm giá đã hết lượt sử dụng" };
  if (subtotalMinor < c.minSubtotal) return { ok: false, reason: "Đơn hàng chưa đạt giá trị tối thiểu để dùng mã" };
  const raw = c.type === "PERCENT" ? Math.floor((subtotalMinor * c.value) / 100) : c.value;
  return { ok: true, discountMinor: Math.max(0, Math.min(raw, subtotalMinor)) };
}

export function computeTotals(subtotalMinor: number, discountMinor: number, method: ShippingMethod) {
  const shippingMinor = shippingFee(subtotalMinor - discountMinor > 0 ? subtotalMinor : 0, method);
  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    totalMinor: Math.max(0, subtotalMinor - discountMinor) + shippingMinor,
  };
}
