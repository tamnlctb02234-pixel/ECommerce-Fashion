// Đọc dữ liệu từ Open Food Facts (sản phẩm) và Open Prices (giá). Dữ liệu theo giấy phép ODbL / DbCL.
// Các hàm parse là hàm thuần để có thể kiểm thử bằng unit test mà không cần mạng.
import { slugify } from "../utils";
import { toMinor } from "../env";

export const OFF_SEARCH = "https://world.openfoodfacts.org/api/v2/search";
export const PRICES_API = "https://prices.openfoodfacts.org/api/v1/prices";
export const OFF_FIELDS = [
  "code", "product_name", "brands", "quantity", "categories_tags", "image_front_url", "image_url",
  "ingredients_text", "nutriscore_grade", "origins", "generic_name", "url",
].join(",");

export type OffProduct = Record<string, unknown>;
export type OpenPrice = {
  id: number;
  product_code: string;
  price: number;
  price_is_discounted?: boolean;
  price_without_discount?: number | null;
  currency: string;
  date: string;
  location?: { osm_name?: string | null; osm_address_city?: string | null; osm_address_country?: string | null } | null;
};

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

export type ParsedProduct = {
  barcode: string;
  name: string;
  brand: string | null;
  quantityLabel: string | null;
  imageUrl: string | null;
  description: string | null;
  ingredients: string | null;
  nutriScore: string | null;
  origins: string | null;
  sourceUrl: string;
};

export function parseOffProduct(p: OffProduct): ParsedProduct | null {
  const code = str(p.code);
  const name = str(p.product_name);
  if (!code || !/^\d{6,14}$/.test(code) || !name) return null;
  const brand = str(p.brands)?.split(",")[0]?.trim() || null;
  const nutri = str(p.nutriscore_grade)?.toLowerCase();
  return {
    barcode: code,
    name,
    brand,
    quantityLabel: str(p.quantity),
    imageUrl: str(p.image_front_url) ?? str(p.image_url),
    description: str(p.generic_name),
    ingredients: str(p.ingredients_text),
    nutriScore: nutri && /^[a-e]$/.test(nutri) ? nutri : null,
    origins: str(p.origins),
    sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
  };
}

export type ParsedPrice = {
  priceMinor: number;
  compareAtMinor: number | null;
  currency: string;
  observedAt: Date;
  store: string | null;
  sourceUrl: string;
};

// Chọn giá mới nhất có đúng tiền tệ của cửa hàng.
export function pickLatestPrice(items: OpenPrice[], currency: string, code: string): ParsedPrice | null {
  const valid = items
    .filter((i) => i.currency === currency && typeof i.price === "number" && i.price > 0 && i.product_code === code)
    .sort((a, b) => b.date.localeCompare(a.date));
  const p = valid[0];
  if (!p) return null;
  const priceMinor = toMinor(p.price, currency);
  const was = p.price_is_discounted && p.price_without_discount ? toMinor(p.price_without_discount, currency) : null;
  const store = [p.location?.osm_name, p.location?.osm_address_city].filter(Boolean).join(", ") || null;
  return {
    priceMinor,
    compareAtMinor: was && was > priceMinor ? was : null,
    currency,
    observedAt: new Date(p.date),
    store,
    sourceUrl: `https://prices.openfoodfacts.org/prices/${p.id}`,
  };
}

export const categorySlug = (name: string) => slugify(name);

export async function fetchJson<T>(url: string, userAgent: string, retries = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": userAgent, Accept: "application/json" } });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      continue;
    }
    throw new Error(`HTTP ${res.status} khi gọi ${url}`);
  }
}
