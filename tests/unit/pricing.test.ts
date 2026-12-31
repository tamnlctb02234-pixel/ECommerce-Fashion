import { describe, expect, it } from "vitest";
import { computeTotals, evaluateCoupon, shippingFee, type CouponLike } from "@/lib/pricing";

const coupon = (o: Partial<CouponLike> = {}): CouponLike => ({ code: "X", type: "PERCENT", value: 10, minSubtotal: 0, maxUses: null, usedCount: 0, startsAt: null, expiresAt: null, isActive: true, ...o });

describe("shippingFee", () => {
  it("miễn phí tiêu chuẩn khi đạt ngưỡng", () => expect(shippingFee(6000, "standard")).toBe(0));
  it("tính phí tiêu chuẩn dưới ngưỡng", () => expect(shippingFee(1000, "standard")).toBeGreaterThan(0));
  it("phí nhanh luôn áp dụng", () => expect(shippingFee(9000, "express")).toBeGreaterThan(0));
  it("giỏ trống không tính phí", () => expect(shippingFee(0, "express")).toBe(0));
});

describe("evaluateCoupon", () => {
  it("giảm theo phần trăm", () => expect(evaluateCoupon(coupon(), 1000)).toEqual({ ok: true, discountMinor: 100 }));
  it("giảm cố định không vượt quá tạm tính", () => expect(evaluateCoupon(coupon({ type: "FIXED", value: 5000 }), 1000)).toEqual({ ok: true, discountMinor: 1000 }));
  it("từ chối mã hết hạn", () => expect(evaluateCoupon(coupon({ expiresAt: new Date(Date.now() - 1000) }), 1000).ok).toBe(false));
  it("từ chối mã chưa bắt đầu", () => expect(evaluateCoupon(coupon({ startsAt: new Date(Date.now() + 99999) }), 1000).ok).toBe(false));
  it("từ chối mã hết lượt", () => expect(evaluateCoupon(coupon({ maxUses: 2, usedCount: 2 }), 1000).ok).toBe(false));
  it("từ chối khi chưa đạt đơn tối thiểu", () => expect(evaluateCoupon(coupon({ minSubtotal: 5000 }), 1000).ok).toBe(false));
  it("từ chối mã tắt", () => expect(evaluateCoupon(coupon({ isActive: false }), 1000).ok).toBe(false));
});

describe("computeTotals", () => {
  it("cộng đúng tổng", () => {
    const t = computeTotals(2000, 200, "express");
    expect(t.totalMinor).toBe(2000 - 200 + t.shippingMinor);
  });
  it("không âm", () => expect(computeTotals(100, 500, "standard").totalMinor).toBeGreaterThanOrEqual(0));
});
