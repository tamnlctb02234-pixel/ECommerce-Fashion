/**
 * Đồng bộ sản phẩm thật từ Open Food Facts + giá thật từ Open Prices.
 * Chạy:  npm run sync:products -- --per-category 12
 * Tùy chọn:
 *   --per-category N   số sản phẩm tối đa cho mỗi danh mục (mặc định 12)
 *   --include-unpriced giữ cả sản phẩm chưa có giá (trạng thái UNAVAILABLE, không thể mua)
 *   --categories a,b   chỉ đồng bộ một số danh mục (khóa trong CATEGORIES bên dưới)
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { CURRENCY } from "../src/lib/env";
import { slugify } from "../src/lib/utils";
import {
  OFF_FIELDS, OFF_SEARCH, PRICES_API, fetchJson, parseOffProduct, pickLatestPrice,
  type OffProduct, type OpenPrice,
} from "../src/lib/sync/off";

// Danh mục cửa hàng -> thẻ danh mục Open Food Facts (taxonomy chính thức).
const CATEGORIES: Record<string, { name: string; tag: string; description: string }> = {
  chocolates: { name: "Chocolate", tag: "en:chocolates", description: "Các loại chocolate." },
  coffees: { name: "Cà phê", tag: "en:coffees", description: "Cà phê hạt, bột và viên nang." },
  teas: { name: "Trà", tag: "en:teas", description: "Trà các loại." },
  "olive-oils": { name: "Dầu ô liu", tag: "en:olive-oils", description: "Dầu ô liu." },
  honeys: { name: "Mật ong", tag: "en:honeys", description: "Mật ong." },
  jams: { name: "Mứt", tag: "en:jams", description: "Mứt trái cây." },
  biscuits: { name: "Bánh quy", tag: "en:biscuits", description: "Bánh quy và bánh ngọt khô." },
  pastas: { name: "Mì ống", tag: "en:pastas", description: "Mì ống và pasta." },
};

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const flag = (name: string) => process.argv.includes(`--${name}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const ua = process.env.SYNC_USER_AGENT;
  if (!ua || ua.includes("email-cua-ban")) {
    throw new Error("Hãy đặt SYNC_USER_AGENT trong .env với tên ứng dụng và email liên hệ thật của bạn (Open Food Facts yêu cầu).");
  }
  const perCategory = Number(arg("per-category") ?? 12);
  const includeUnpriced = flag("include-unpriced");
  const only = arg("categories")?.split(",");
  const country = process.env.SYNC_COUNTRY || "france";
  const now = new Date();
  let kept = 0, skippedNoPrice = 0, skippedNoImage = 0, failed = 0;

  for (const [key, cat] of Object.entries(CATEGORIES)) {
    if (only && !only.includes(key)) continue;
    console.log(`\n== ${cat.name} (${cat.tag})`);
    const category = await prisma.category.upsert({
      where: { slug: slugify(cat.name) },
      create: { name: cat.name, slug: slugify(cat.name), offTag: cat.tag, description: cat.description, dataStatus: "VERIFIED" },
      update: { offTag: cat.tag },
    });

    let list: { products?: OffProduct[] };
    try {
      const url = `${OFF_SEARCH}?categories_tags=${encodeURIComponent(cat.tag)}&countries_tags_en=${encodeURIComponent(country)}&fields=${OFF_FIELDS}&sort_by=unique_scans_n&page_size=${perCategory * 4}`;
      list = await fetchJson(url, ua);
    } catch (e) {
      console.error("  Không lấy được danh sách:", (e as Error).message);
      failed++;
      continue;
    }

    let n = 0;
    for (const raw of list.products ?? []) {
      if (n >= perCategory) break;
      const p = parseOffProduct(raw);
      if (!p) continue;
      if (!p.imageUrl) { skippedNoImage++; continue; }

      await sleep(700); // lịch sự với máy chủ Open Prices
      let price = null;
      try {
        const res = await fetchJson<{ items: OpenPrice[] }>(`${PRICES_API}?product_code=${p.barcode}&currency=${CURRENCY}&order_by=-date&size=10`, ua);
        price = pickLatestPrice(res.items ?? [], CURRENCY, p.barcode);
      } catch (e) {
        console.error(`  ! giá ${p.barcode}:`, (e as Error).message);
      }
      if (!price && !includeUnpriced) { skippedNoPrice++; continue; }

      const brand = p.brand
        ? await prisma.brand.upsert({
            where: { slug: slugify(p.brand) || "khac" },
            create: { name: p.brand, slug: slugify(p.brand) || "khac", sourceName: "Open Food Facts", sourceUrl: p.sourceUrl, lastSyncedAt: now },
            update: { lastSyncedAt: now },
          })
        : null;

      const data = {
        name: p.name, description: p.description, ingredients: p.ingredients, quantityLabel: p.quantityLabel,
        nutriScore: p.nutriScore, origins: p.origins, categoryId: category.id, brandId: brand?.id ?? null,
        priceMinor: price?.priceMinor ?? null, compareAtMinor: price?.compareAtMinor ?? null, currency: CURRENCY,
        priceObservedAt: price?.observedAt ?? null, priceStore: price?.store ?? null, priceSourceUrl: price?.sourceUrl ?? null,
        sourceName: "Open Food Facts" + (price ? " + Open Prices" : ""), sourceUrl: p.sourceUrl, lastSyncedAt: now,
        dataStatus: price ? ("VERIFIED" as const) : ("UNAVAILABLE" as const),
      };
      const existing = await prisma.product.findUnique({ where: { barcode: p.barcode } });
      const product = existing
        ? await prisma.product.update({ where: { id: existing.id }, data })
        : await prisma.product.create({ data: { ...data, barcode: p.barcode, slug: `${slugify(p.name)}-${p.barcode.slice(-5)}` } });

      const hasImage = await prisma.productImage.count({ where: { productId: product.id } });
      if (!hasImage) await prisma.productImage.create({ data: { productId: product.id, url: p.imageUrl, alt: p.name, position: 0, sourceUrl: p.sourceUrl } });
      else await prisma.productImage.updateMany({ where: { productId: product.id, position: 0 }, data: { url: p.imageUrl } });

      const variant = await prisma.productVariant.findUnique({ where: { sku: p.barcode } });
      if (!variant) {
        // Tồn kho khởi tạo = 0: số lượng do chủ cửa hàng khai báo, không tự bịa.
        await prisma.productVariant.create({
          data: { productId: product.id, sku: p.barcode, label: p.quantityLabel || "Mặc định", isDefault: true, inventory: { create: { quantity: 0 } } },
        });
      }
      n++; kept++;
      console.log(`  + ${p.name}${price ? `  (${(price.priceMinor / 100).toFixed(2)} ${CURRENCY})` : "  (chưa có giá)"}`);
    }
  }

  console.log(`\nXong: giữ ${kept} sản phẩm, bỏ ${skippedNoPrice} (chưa có giá ${CURRENCY}), bỏ ${skippedNoImage} (không có ảnh), ${failed} danh mục lỗi.`);
  console.log("Tồn kho đang là 0. Đặt tồn kho tại Admin > Tồn kho hoặc: npm run stock:set -- --all 10");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
