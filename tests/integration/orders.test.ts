import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/atelier_larder_test?schema=public";
if (!/test/i.test(process.env.DATABASE_URL)) throw new Error("Chỉ chạy integration test trên CSDL có chữ 'test'.");

const { prisma } = await import("@/lib/db");
const { placeOrder } = await import("@/lib/services/checkout");
const { cancelRestock } = await import("@/lib/services/checkout");
const { ApiError } = await import("@/lib/http");

const input = { email: "t@example.test", fullName: "T", phone: "0901234567", line1: "1 A", city: "HN", country: "VN", shippingMethod: "standard" as const, paymentMethod: "COD" as const };
let variantId = "";
const cleanup: string[] = [];

async function makeCart(qty: number, couponId?: string) {
  const cart = await prisma.cart.create({ data: { couponId, items: { create: { variantId, quantity: qty } } } });
  cleanup.push(cart.id);
  return cart.id;
}
const stock = async () => (await prisma.inventory.findUnique({ where: { variantId } }))!.quantity;

beforeAll(async () => {
  const p = await prisma.product.create({
    data: { slug: `it-${Date.now()}`, name: "IT Product", priceMinor: 1000, sourceName: "test", sourceUrl: "http://localhost/test", dataStatus: "DEMO", variants: { create: { sku: `IT-${Date.now()}`, label: "x", inventory: { create: { quantity: 5 } } } } },
    include: { variants: true },
  });
  variantId = p.variants[0].id;
});
afterAll(async () => { await prisma.$disconnect(); });

describe("placeOrder", () => {
  it("tạo đơn, trừ kho và xóa giỏ", async () => {
    const before = await stock();
    const r = await placeOrder(await makeCart(2), null, input);
    expect(r.code).toMatch(/^AL-/);
    expect(await stock()).toBe(before - 2);
    const order = await prisma.order.findUnique({ where: { code: r.code }, include: { items: true, payment: true } });
    expect(order?.isDemo).toBe(true);
    expect(order?.subtotalMinor).toBe(2000);
    expect(order?.totalMinor).toBe(order!.subtotalMinor - order!.discountMinor + order!.shippingMinor);
    expect(order?.payment?.method).toBe("COD");
    expect(order?.items[0].unitMinor).toBe(1000);
  });

  it("từ chối khi vượt tồn kho và không trừ kho", async () => {
    const before = await stock();
    await expect(placeOrder(await makeCart(before + 1), null, input)).rejects.toBeInstanceOf(ApiError);
    expect(await stock()).toBe(before);
  });

  it("từ chối giỏ trống", async () => {
    const cart = await prisma.cart.create({ data: {} });
    await expect(placeOrder(cart.id, null, input)).rejects.toThrow(/trống/);
  });

  it("hai đơn đồng thời không bán vượt kho", async () => {
    await prisma.inventory.update({ where: { variantId }, data: { quantity: 3 } });
    const [a, b] = await Promise.allSettled([placeOrder(await makeCart(2), null, input), placeOrder(await makeCart(2), null, input)]);
    expect([a.status, b.status].filter((s) => s === "fulfilled")).toHaveLength(1);
    expect(await stock()).toBe(1);
  });

  it("áp mã giảm giá và tăng lượt dùng, từ chối khi hết lượt", async () => {
    await prisma.inventory.update({ where: { variantId }, data: { quantity: 10 } });
    const c = await prisma.coupon.create({ data: { code: `IT${Date.now()}`, type: "PERCENT", value: 10, maxUses: 1, isDemo: true } });
    const r = await placeOrder(await makeCart(1, c.id), null, input);
    const o = await prisma.order.findUnique({ where: { code: r.code } });
    expect(o?.discountMinor).toBe(100);
    expect((await prisma.coupon.findUnique({ where: { id: c.id } }))?.usedCount).toBe(1);
    await expect(placeOrder(await makeCart(1, c.id), null, input)).rejects.toBeInstanceOf(ApiError);
  });

  it("hoàn kho khi hủy đơn", async () => {
    await prisma.inventory.update({ where: { variantId }, data: { quantity: 10 } });
    const r = await placeOrder(await makeCart(3), null, input);
    expect(await stock()).toBe(7);
    const o = await prisma.order.findUnique({ where: { code: r.code } });
    await cancelRestock(o!.id);
    expect(await stock()).toBe(10);
  });
});
