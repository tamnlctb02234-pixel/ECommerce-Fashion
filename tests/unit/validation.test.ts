import { describe, expect, it } from "vitest";
import { registerSchema, checkoutSchema, loginSchema, listingQuerySchema } from "@/lib/validation/schemas";
import { slugify, orderCode } from "@/lib/utils";

describe("registerSchema", () => {
  const ok = { name: "Nguyễn An", email: "AN@Example.com", password: "Matkhau123" };
  it("chấp nhận và chuẩn hóa email", () => expect(registerSchema.parse(ok).email).toBe("an@example.com"));
  it("từ chối mật khẩu ngắn", () => expect(registerSchema.safeParse({ ...ok, password: "a1" }).success).toBe(false));
  it("từ chối mật khẩu không có số", () => expect(registerSchema.safeParse({ ...ok, password: "abcdefghij" }).success).toBe(false));
  it("từ chối email sai", () => expect(registerSchema.safeParse({ ...ok, email: "x" }).success).toBe(false));
});

describe("checkoutSchema", () => {
  const ok = { email: "a@b.co", fullName: "An", phone: "0901234567", line1: "1 Đường A", city: "Hà Nội", shippingMethod: "standard", paymentMethod: "COD" };
  it("chấp nhận dữ liệu hợp lệ", () => expect(checkoutSchema.safeParse(ok).success).toBe(true));
  it("từ chối số điện thoại sai", () => expect(checkoutSchema.safeParse({ ...ok, phone: "abc" }).success).toBe(false));
  it("từ chối thanh toán thẻ khi chưa tích hợp", () => expect(checkoutSchema.safeParse({ ...ok, paymentMethod: "CARD" }).success).toBe(false));
});

describe("loginSchema / listingQuerySchema", () => {
  it("yêu cầu mật khẩu", () => expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false));
  it("giá trị mặc định của danh sách", () => { const q = listingQuerySchema.parse({}); expect(q.page).toBe(1); expect(q.sort).toBe("newest"); });
  it("giới hạn pageSize", () => expect(listingQuerySchema.safeParse({ pageSize: "500" }).success).toBe(false));
});

describe("utils", () => {
  it("slugify bỏ dấu tiếng Việt", () => expect(slugify("Cà phê Đặc Biệt")).toBe("ca-phe-dac-biet"));
  it("orderCode đúng định dạng", () => expect(orderCode()).toMatch(/^AL-\d{8}-[0-9A-Z]{6}$/));
});
