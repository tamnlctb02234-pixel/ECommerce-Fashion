import { describe, expect, it } from "vitest";
import { parseOffProduct, pickLatestPrice, type OpenPrice } from "@/lib/sync/off";

describe("parseOffProduct", () => {
  it("đọc sản phẩm hợp lệ", () => {
    const p = parseOffProduct({ code: "3017620422003", product_name: "Sản phẩm A", brands: "Hãng A, Hãng B", image_front_url: "https://images.openfoodfacts.org/x.jpg", nutriscore_grade: "E", quantity: "400 g" });
    expect(p).toMatchObject({ barcode: "3017620422003", brand: "Hãng A", nutriScore: "e", quantityLabel: "400 g", sourceUrl: "https://world.openfoodfacts.org/product/3017620422003" });
  });
  it("bỏ qua sản phẩm thiếu tên hoặc mã vạch sai", () => {
    expect(parseOffProduct({ code: "3017620422003" })).toBeNull();
    expect(parseOffProduct({ code: "abc", product_name: "X" })).toBeNull();
  });
  it("bỏ Nutri-Score không hợp lệ", () => expect(parseOffProduct({ code: "3017620422003", product_name: "X", nutriscore_grade: "unknown" })?.nutriScore).toBeNull());
});

describe("pickLatestPrice", () => {
  const mk = (o: Partial<OpenPrice>): OpenPrice => ({ id: 1, product_code: "111111111111", price: 2.5, currency: "EUR", date: "2026-01-01", ...o });
  it("chọn giá mới nhất đúng tiền tệ", () => {
    const r = pickLatestPrice([mk({ id: 1, date: "2025-01-01", price: 1 }), mk({ id: 2, date: "2026-03-01", price: 3.2 }), mk({ id: 3, date: "2026-05-01", currency: "USD", price: 9 })], "EUR", "111111111111");
    expect(r?.priceMinor).toBe(320);
    expect(r?.sourceUrl).toContain("/prices/2");
  });
  it("trả null khi không có giá phù hợp", () => expect(pickLatestPrice([mk({ currency: "USD" })], "EUR", "111111111111")).toBeNull());
  it("chỉ ghi giá gốc khi có giảm giá thật", () => {
    const r = pickLatestPrice([mk({ price: 2, price_is_discounted: true, price_without_discount: 3 })], "EUR", "111111111111");
    expect(r?.compareAtMinor).toBe(300);
  });
  it("bỏ giá không dương", () => expect(pickLatestPrice([mk({ price: 0 })], "EUR", "111111111111")).toBeNull());
});
