import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getProductBySlug, productReviews, relatedProducts } from "@/lib/services/catalog";
import { getSession } from "@/lib/auth/session";
import { canReview } from "@/lib/services/engagement";
import { formatMoney } from "@/lib/money";
import { SITE_URL, currencyDigits } from "@/lib/env";
import { Gallery } from "@/components/shop/Gallery";
import { ProductBuy } from "@/components/shop/ProductBuy";
import { ReviewForm } from "@/components/shop/ReviewForm";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { ProductCardView } from "@/components/shop/ProductCardView";
import { Stars } from "@/components/ui/Stars";
import { Price } from "@/components/ui/Price";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: "Không tìm thấy sản phẩm" };
  const desc = p.description ?? `${p.name}${p.brand ? ` — ${p.brand.name}` : ""}`;
  return {
    title: p.name, description: desc, alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: desc, images: p.images[0] ? [p.images[0].url] : undefined, type: "website" },
  };
}

export default async function ProductPage({ params }: P) {
  const p = await getProductBySlug((await params).slug);
  if (!p) notFound();
  const session = await getSession();
  const [rev, related, mayReview] = await Promise.all([
    productReviews(p.id),
    relatedProducts(p.id, p.categoryId),
    session ? canReview(session.userId, p.id) : Promise.resolve(false),
  ]);
  const v = p.variants[0];
  const stock = v?.inventory?.quantity ?? 0;

  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, image: p.images.map((i) => i.url), sku: v?.sku, gtin: p.barcode ?? undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand.name } : undefined, description: p.description ?? undefined,
    ...(p.priceMinor != null && p.dataStatus === "VERIFIED" ? { offers: { "@type": "Offer", priceCurrency: p.currency, price: (p.priceMinor / 10 ** currencyDigits(p.currency)).toFixed(currencyDigits(p.currency)), availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `${SITE_URL}/product/${p.slug}` } } : {}),
    ...(rev.count > 0 && rev.avg ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rev.avg.toFixed(1), reviewCount: rev.count } } : {}),
  };

  const d = p.detail;
  const specs: [string, string | null][] = [
    ["Mã sản phẩm", v?.sku ?? null],
    ["Kích cỡ", p.quantityLabel],
    ["Màu sắc", d?.color ?? null],
    ["Phom dáng", d?.fit ?? null],
    ["Trọng lượng", d?.weight ?? null],
    ["Mùa phù hợp", d?.season ?? null],
    ["Xuất xứ", p.origins],
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="container-x py-10">
        <nav aria-label="Breadcrumb" className="mb-8 text-xs text-mute">
          <Link href="/shop" className="u-link">Cửa hàng</Link>
          {p.category && <> / <Link href={`/shop?category=${p.category.slug}`} className="u-link">{p.category.name}</Link></>}
        </nav>
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-7"><Gallery images={p.images.map((i) => ({ url: i.url, alt: i.alt }))} name={p.name} /></div>
          <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
            {p.brand && <p className="eyebrow mb-3">{p.brand.name}</p>}
            <h1 className="text-[clamp(1.9rem,3.4vw,3rem)] leading-tight">{p.name}</h1>
            <div className="mt-4 flex items-center gap-4">
              <Price minor={p.priceMinor} compareAt={p.compareAtMinor && p.priceMinor && p.compareAtMinor > p.priceMinor ? p.compareAtMinor : null} currency={p.currency} className="text-2xl" />
              {rev.count > 0 && rev.avg && <span className="flex items-center gap-1 text-sm text-mute"><Stars value={rev.avg} />({rev.count})</span>}
            </div>
            {p.priceMinor != null && (
              <p className="mt-2 text-xs text-mute">
                Giá niêm yết tại {p.priceStore ?? "Atelier Mode"} · Hỗ trợ kiểm tra hàng khi nhận.
              </p>
            )}
            {p.description && <p className="mt-6 leading-relaxed text-ink-2">{p.description}</p>}
            <div className="mt-8"><ProductBuy productId={p.id} variantId={v?.id ?? null} stock={stock} hasPrice={p.priceMinor != null} /></div>
            <div className="mt-10 divide-y divide-line border-y border-line text-sm">
              <details className="group py-4" open><summary className="cursor-pointer list-none eyebrow">Thông tin chi tiết</summary>
                <dl className="mt-4 grid grid-cols-[125px_1fr] gap-y-2.5">
                  {specs.filter(([, val]) => val).map(([k, val]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd>{val}</dd></div>)}
                </dl>
              </details>
              {(d?.material || p.ingredients) && (
                <details className="py-4" open><summary className="cursor-pointer list-none eyebrow">Chất liệu & Bảo quản</summary>
                  <div className="mt-4 space-y-2 leading-relaxed text-ink-2">
                    {d?.material && <p><strong className="font-medium text-ink">Chất liệu:</strong> {d.material}</p>}
                    {(d?.careInstructions || p.ingredients) && <p><strong className="font-medium text-ink">Bảo quản:</strong> {d?.careInstructions ?? p.ingredients}</p>}
                  </div>
                </details>
              )}
              {d?.sizeGuide && (
                <details className="py-4"><summary className="cursor-pointer list-none eyebrow">Hướng dẫn chọn size / Kích thước</summary>
                  <p className="mt-4 leading-relaxed text-ink-2">{d.sizeGuide}</p></details>
              )}
              {d?.styleNotes && (
                <details className="py-4"><summary className="cursor-pointer list-none eyebrow">Gợi ý phối đồ</summary>
                  <p className="mt-4 leading-relaxed text-ink-2">{d.styleNotes}</p></details>
              )}
              <details className="py-4"><summary className="cursor-pointer list-none eyebrow">Vận chuyển</summary>
                <p className="mt-4 leading-relaxed text-ink-2">Giao hàng toàn quốc: tiêu chuẩn (30.000₫) hoặc nhanh (50.000₫). Miễn phí vận chuyển tiêu chuẩn cho đơn từ 500.000₫.</p></details>
              <details className="py-4"><summary className="cursor-pointer list-none eyebrow">Đổi trả & Bảo hành</summary>
                <p className="mt-4 leading-relaxed text-ink-2">{d?.warranty ?? "Hỗ trợ đổi size/mẫu hoặc trả hàng trong vòng 7 ngày kể từ khi nhận hàng nếu sản phẩm còn nguyên tem mác."}</p></details>
            </div>
          </div>
        </div>

        <section className="mt-24" aria-labelledby="reviews-h">
          <h2 id="reviews-h" className="text-3xl">Đánh giá</h2>
          {rev.count === 0 ? <p className="mt-4 text-sm text-mute">Chưa có đánh giá nào. Chỉ khách đã nhận hàng mới có thể đánh giá.</p> : (
            <ul className="mt-8 grid gap-6 md:grid-cols-2">
              {rev.rows.map((r) => (
                <li key={r.id} className="border border-line p-6">
                  <Stars value={r.rating} />{r.title && <p className="mt-3 font-display text-lg">{r.title}</p>}
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{r.body}</p>
                  <p className="mt-4 text-xs text-mute">{r.user.name} · {r.createdAt.toLocaleDateString("vi-VN")}</p>
                </li>
              ))}
            </ul>
          )}
          {mayReview && <ReviewForm productId={p.id} />}
        </section>
      </div>

      {related.length > 0 && (
        <section className="container-x mt-24">
          <h2 className="mb-10 text-3xl">Sản phẩm liên quan</h2>
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{related.map((r) => <ProductCardView key={r.id} p={r} />)}</div>
        </section>
      )}
      <RecentlyViewed currentId={p.id} />
    </>
  );
}
