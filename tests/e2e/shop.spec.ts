import { test, expect } from "@playwright/test";

const email = `e2e${Date.now()}@example.test`;

test("trang chủ hiển thị và có điều hướng chính", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cửa hàng" }).first()).toBeVisible();
});

test("đăng ký → tìm kiếm → lọc → xem chi tiết → giỏ hàng → checkout COD → đơn hàng", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Họ tên").fill("Người Kiểm Thử");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Matkhau123");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL("**/account");
  await expect(page.getByText("Xin chào, Người Kiểm Thử")).toBeVisible();

  await page.goto("/shop");
  await page.getByLabel("Sắp xếp").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
  await page.getByLabel("Chỉ hiện còn hàng").click();
  await expect(page).toHaveURL(/inStock=1/);

  await page.getByRole("button", { name: "Tìm kiếm" }).click();
  await page.getByLabel(/Tìm sản phẩm/).fill("thử nghiệm 05");
  await expect(page.getByRole("link", { name: /Sản phẩm thử nghiệm 05/ }).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=/);

  await page.getByRole("link", { name: /Sản phẩm thử nghiệm 05/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /thử nghiệm 05/ })).toBeVisible();
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Giỏ hàng" })).toBeVisible();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await page.waitForURL("**/cart");
  await expect(page.getByText(/× ?2|^2$/).first()).toBeVisible();

  await page.getByLabel("Mã giảm giá").fill("DEMO10");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText("Giảm giá")).toBeVisible();

  await page.getByRole("link", { name: "Thanh toán" }).click();
  await page.waitForURL("**/checkout");
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page.getByText("Nhập địa chỉ").first()).toBeVisible(); // validation phía client

  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByLabel("Địa chỉ", { exact: true }).fill("12 Nguyễn Huệ");
  await page.getByLabel("Tỉnh / Thành phố").fill("TP. Hồ Chí Minh");
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await page.waitForURL(/\/order\/AL-/);
  await expect(page.getByRole("heading", { level: 1, name: /Đơn hàng AL-/ })).toBeVisible();

  await page.goto("/account/orders");
  await expect(page.getByRole("link", { name: /AL-/ }).first()).toBeVisible();
});

test("wishlist yêu cầu đăng nhập", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: /Thêm vào yêu thích/ }).first().click();
  await page.waitForURL(/\/login/);
});

test("khu vực admin chuyển hướng khi chưa đăng nhập", async ({ page }) => {
  await page.goto("/admin");
  await page.waitForURL(/\/login\?next/);
});

test("admin: đăng nhập, xem dashboard, thêm danh mục", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin.test@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("AdminPass123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/admin");
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await page.goto("/admin/categories");
  await page.getByRole("button", { name: "Thêm" }).click();
  const name = `Danh mục E2E ${Date.now()}`;
  await page.getByLabel("Tên danh mục").fill(name);
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByText(name)).toBeVisible();
});

test("người dùng thường không vào được admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("demo.customer@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("DemoPass123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/account");
  await page.goto("/admin");
  await expect(page).toHaveURL(/localhost:\d+\/$/);
});

test("mobile: menu mở được", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("navigation", { name: "Menu di động" })).toBeVisible();
  await ctx.close();
});
