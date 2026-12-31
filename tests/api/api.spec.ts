import { test, expect, request as pwRequest } from "@playwright/test";

const uniq = () => `u${Date.now()}${Math.floor(Math.random() * 1e4)}@example.test`;

test.describe("API công khai", () => {
  test("health", async ({ request }) => {
    const r = await request.get("/api/health");
    expect(r.ok()).toBeTruthy();
  });

  test("danh sách sản phẩm: phân trang, lọc, sắp xếp", async ({ request }) => {
    const all = await (await request.get("/api/products?pageSize=48")).json();
    expect(all.total).toBeGreaterThan(5);
    const asc = (await (await request.get("/api/products?sort=price_asc&pageSize=48")).json()).items.map((i: { priceMinor: number }) => i.priceMinor);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = (await (await request.get("/api/products?sort=price_desc&pageSize=48")).json()).items.map((i: { priceMinor: number }) => i.priceMinor);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const priced = await (await request.get("/api/products?minPrice=10&maxPrice=20&pageSize=48")).json();
    for (const i of priced.items) { expect(i.priceMinor).toBeGreaterThanOrEqual(1000); expect(i.priceMinor).toBeLessThanOrEqual(2000); }
    const search = await (await request.get("/api/products?q=Sản phẩm thử nghiệm 03")).json();
    expect(search.items.length).toBe(1);
    const stock = await (await request.get("/api/products?inStock=1&pageSize=48")).json();
    expect(stock.items.every((i: { stock: number }) => i.stock > 0)).toBe(true);
  });

  test("tham số không hợp lệ trả 400", async ({ request }) => {
    expect((await request.get("/api/products?pageSize=999")).status()).toBe(400);
  });

  test("tìm kiếm gợi ý", async ({ request }) => {
    const d = await (await request.get("/api/search?q=thử nghiệm")).json();
    expect(d.items.length).toBeGreaterThan(0);
  });
});

test.describe("Xác thực & phân quyền", () => {
  test("đăng ký, đăng nhập, sai mật khẩu, đăng xuất", async ({ request }) => {
    const email = uniq();
    const reg = await request.post("/api/auth/register", { data: { name: "Người Dùng", email, password: "Matkhau123" } });
    expect(reg.status()).toBe(201);
    expect((await request.get("/api/auth/me")).ok()).toBeTruthy();
    expect((await (await request.get("/api/auth/me")).json()).user.email).toBe(email);
    const dup = await request.post("/api/auth/register", { data: { name: "X Y", email, password: "Matkhau123" } });
    expect(dup.status()).toBe(409);
    await request.post("/api/auth/logout");
    expect((await (await request.get("/api/auth/me")).json()).user).toBeNull();
    expect((await request.post("/api/auth/login", { data: { email, password: "Saimatkhau1" } })).status()).toBe(401);
    expect((await request.post("/api/auth/login", { data: { email, password: "Matkhau123" } })).ok()).toBeTruthy();
  });

  test("mật khẩu yếu bị từ chối", async ({ request }) => {
    expect((await request.post("/api/auth/register", { data: { name: "A B", email: uniq(), password: "123" } })).status()).toBe(400);
  });

  test("khách không vào được API admin; khách hàng thường bị 403; admin được", async ({ playwright, baseURL }) => {
    const anon = await pwRequest.newContext({ baseURL });
    expect((await anon.get("/api/admin/products")).status()).toBe(401);
    expect((await anon.get("/api/admin/stats")).status()).toBe(401);

    const cust = await pwRequest.newContext({ baseURL });
    await cust.post("/api/auth/register", { data: { name: "Khách A", email: uniq(), password: "Matkhau123" } });
    expect((await cust.get("/api/admin/products")).status()).toBe(403);
    expect((await cust.post("/api/admin/products", { data: {} })).status()).toBe(403);

    const admin = await pwRequest.newContext({ baseURL });
    expect((await admin.post("/api/auth/login", { data: { email: "admin.test@example.test", password: "AdminPass123" } })).ok()).toBeTruthy();
    const list = await admin.get("/api/admin/products");
    expect(list.ok()).toBeTruthy();
    expect((await admin.get("/api/admin/stats")).ok()).toBeTruthy();
  });

  test("không cho đọc đơn hàng người khác nếu thiếu token", async ({ request }) => {
    expect((await request.get("/api/orders/AL-00000000-XXXXXX")).status()).toBe(404);
  });
});

test.describe("Giỏ hàng & thanh toán", () => {
  test("thêm, cập nhật, vượt tồn kho, mã giảm giá, đặt hàng COD", async ({ request }) => {
    const items = (await (await request.get("/api/products?inStock=1&pageSize=5")).json()).items;
    const p = items[0];
    const add = await request.post("/api/cart", { data: { variantId: p.variantId, quantity: 2 } });
    expect(add.status()).toBe(201);
    let cart = await add.json();
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotalMinor).toBe(p.priceMinor * 2);

    const over = await request.post("/api/cart", { data: { variantId: p.variantId, quantity: 99 } });
    expect(over.status()).toBe(409);

    cart = await (await request.patch(`/api/cart/items/${cart.lines[0].id}`, { data: { quantity: 3 } })).json();
    expect(cart.itemCount).toBe(3);

    expect((await request.post("/api/cart/coupon", { data: { code: "KHONGTONTAI" } })).status()).toBe(404);
    cart = await (await request.post("/api/cart/coupon", { data: { code: "demo10" } })).json();
    expect(cart.discountMinor).toBe(Math.floor(cart.subtotalMinor * 0.1));

    const bad = await request.post("/api/checkout", { data: { email: "x" } });
    expect(bad.status()).toBe(400);

    const card = await request.post("/api/checkout", { data: { email: "a@b.co", fullName: "An", phone: "0901234567", line1: "1 A", city: "HN", shippingMethod: "standard", paymentMethod: "CARD" } });
    expect(card.status()).toBe(400);

    const order = await request.post("/api/checkout", { data: { email: "a@b.co", fullName: "An", phone: "0901234567", line1: "1 A", city: "HN", shippingMethod: "express", paymentMethod: "COD" } });
    expect(order.status()).toBe(201);
    const { code, accessToken } = await order.json();
    const detail = await (await request.get(`/api/orders/${code}?t=${accessToken}`)).json();
    expect(detail.order.items[0].quantity).toBe(3);
    expect(detail.order.payment.method).toBe("COD");
    expect((await request.get(`/api/orders/${code}?t=sai`)).status()).toBe(404);

    cart = await (await request.get("/api/cart")).json();
    expect(cart.itemCount).toBe(0);
  });

  test("hết hàng không thể thêm", async ({ request }) => {
    const out = (await (await request.get("/api/products?pageSize=48")).json()).items.find((i: { stock: number }) => i.stock === 0);
    expect(out).toBeTruthy();
    expect((await request.post("/api/cart", { data: { variantId: out.variantId, quantity: 1 } })).status()).toBe(409);
  });
});

test.describe("Admin CRUD & trạng thái đơn", () => {
  test("tạo, sửa, xóa sản phẩm; chuyển trạng thái hợp lệ", async ({ baseURL }) => {
    const admin = await pwRequest.newContext({ baseURL });
    await admin.post("/api/auth/login", { data: { email: "admin.test@example.test", password: "AdminPass123" } });
    const name = `Sản phẩm CRUD ${Date.now()}`;
    const body = { name, priceMajor: 12.5, stock: 7, dataStatus: "DEMO", sourceName: "Kiểm thử", sourceUrl: "http://localhost/crud", isActive: true };

    const bad = await admin.post("/api/admin/products", { data: { ...body, name: "" } });
    expect(bad.status()).toBe(400);

    const created = await admin.post("/api/admin/products", { data: body });
    expect(created.status()).toBe(201);
    const id = (await created.json()).item.id;

    const found = (await (await admin.get(`/api/admin/products?q=${encodeURIComponent(name)}`)).json()).rows[0];
    expect(found.priceMajor).toBe(12.5);
    expect(found.stock).toBe(7);

    expect((await admin.patch(`/api/admin/products/${id}`, { data: { ...body, priceMajor: 15, stock: 9 } })).ok()).toBeTruthy();
    const after = (await (await admin.get(`/api/admin/products?q=${encodeURIComponent(name)}`)).json()).rows[0];
    expect(after.priceMajor).toBe(15);
    expect(after.stock).toBe(9);

    expect((await admin.delete(`/api/admin/products/${id}`)).ok()).toBeTruthy();
    expect((await (await admin.get(`/api/admin/products?q=${encodeURIComponent(name)}`)).json()).total).toBe(0);
  });

  test("không cho nhảy trạng thái đơn không hợp lệ", async ({ baseURL, request }) => {
    const p = (await (await request.get("/api/products?inStock=1&pageSize=3")).json()).items[0];
    await request.post("/api/cart", { data: { variantId: p.variantId, quantity: 1 } });
    const { code } = await (await request.post("/api/checkout", { data: { email: "s@b.co", fullName: "An", phone: "0901234567", line1: "1 A", city: "HN", shippingMethod: "standard", paymentMethod: "COD" } })).json();

    const admin = await pwRequest.newContext({ baseURL });
    await admin.post("/api/auth/login", { data: { email: "admin.test@example.test", password: "AdminPass123" } });
    const order = (await (await admin.get(`/api/admin/orders?q=${code}`)).json()).rows[0];
    expect((await admin.patch(`/api/admin/orders/${order.id}`, { data: { status: "DELIVERED" } })).status()).toBe(422);
    expect((await admin.patch(`/api/admin/orders/${order.id}`, { data: { status: "CONFIRMED" } })).ok()).toBeTruthy();
    expect((await admin.patch(`/api/admin/orders/${order.id}`, { data: { status: "CANCELLED" } })).ok()).toBeTruthy();
  });
});
