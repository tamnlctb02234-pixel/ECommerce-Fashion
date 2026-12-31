import Link from "next/link";
import { prisma } from "@/lib/db";
import { SITE_NAME } from "@/lib/env";
import { homeSections } from "@/lib/services/catalog";
import { Hero } from "@/components/home/Hero";
import { ProductRow, SectionHead } from "@/components/home/Section";
import { Reveal, Parallax } from "@/components/motion/Reveal";
import { Img } from "@/components/ui/Img";
import { Stars } from "@/components/ui/Stars";

export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const s = await homeSections();
  const [heroBanner, promo, reviews] = await Promise.all([
    prisma.banner.findFirst({ where: { placement: "hero", isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.banner.findFirst({ where: { placement: "promo", isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.review.findMany({
      where: { isVisible: true },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { user: { select: { name: true } }, product: { select: { name: true, slug: true } } },
    }),
  ]);
  const heroImages = s.newArrivals.filter((p) => p.image).map((p) => ({ src: p.image!, alt: p.name }));

  return (
    <>
      <Hero banner={heroBanner} images={heroImages} siteName={SITE_NAME} />

      {/* Thanh chọn nhanh danh mục giúp thao tác dễ dàng */}
      {s.categories.length > 0 && (
        <section className="container-x border-y border-line py-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/shop" className="rounded-full border border-ink bg-ink px-5 py-2 text-xs uppercase tracking-[0.14em] text-paper transition-opacity hover:opacity-85">
              Tất cả sản phẩm
            </Link>
            {s.categories.map((c) => (
              <Link key={c.slug} href={`/shop?category=${c.slug}`} className="rounded-full border border-line bg-paper px-5 py-2 text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:border-ink">
                {c.name} <span className="text-mute">({c.count})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {s.categories.length > 0 && (
        <section className="container-x mt-16">
          <SectionHead eyebrow="Danh mục" title="Mua theo danh mục" href="/shop" />
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {s.categories.slice(0, 4).map((c, i) => (
              <Reveal key={c.slug} delay={i * 0.05}>
                <Link href={`/shop?category=${c.slug}`} className="group block">
                  <div className="card-img"><Img src={c.image} alt={c.name} /></div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <h3 className="text-xl"><span className="u-link">{c.name}</span></h3>
                    <span className="text-xs text-mute">{c.count} sản phẩm</span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <ProductRow eyebrow="Mới thêm vào cửa hàng" title="Hàng mới về" items={s.newArrivals} href="/shop?sort=newest" />
      <ProductRow eyebrow="Được yêu thích" title="Xu hướng" items={s.trending} href="/shop" />

      {promo && (
        <section className="container-x mt-20">
          <Reveal>
            <div className="relative overflow-hidden bg-olive px-8 py-16 text-center text-paper md:px-20">
              {promo.eyebrow && <p className="eyebrow !text-paper/75 mb-3">{promo.eyebrow}</p>}
              <h2 className="mx-auto max-w-3xl text-[clamp(1.8rem,3.6vw,3rem)] leading-tight">{promo.title}</h2>
              {promo.subtitle && <p className="mx-auto mt-4 max-w-xl text-paper/85">{promo.subtitle}</p>}
              {promo.ctaHref && (
                <Link href={promo.ctaHref} className="btn mt-8 border-paper text-paper hover:bg-paper hover:text-olive">
                  {promo.ctaLabel ?? "Xem ngay"}
                </Link>
              )}
            </div>
          </Reveal>
        </section>
      )}

      <ProductRow eyebrow="Được mua nhiều nhất" title="Bán chạy" items={s.bestSellers} href="/shop?sort=bestseller" />

      <section id="story" className="container-x mt-24 grid items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Parallax offset={30}>
            <div className="card-img !aspect-[3/4]">
              <Img src={s.newArrivals[0]?.image ?? null} alt={s.newArrivals[0]?.name ?? ""} />
            </div>
          </Parallax>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <Reveal><p className="eyebrow mb-3">Triết lý thiết kế</p></Reveal>
          <Reveal delay={0.08}><h2 className="text-[clamp(1.9rem,3.6vw,3.2rem)] leading-[1.08]">Mặc ít hơn, chọn kỹ hơn</h2></Reveal>
          <Reveal delay={0.16}>
            <div className="mt-6 space-y-4 text-[1rem] leading-relaxed text-ink-2">
              <p>{SITE_NAME} tập trung vào những món đồ nền tảng: áo thun cotton dày dặn, sơ mi linen thoáng mát, blazer đứng phom và túi da bền đẹp theo thời gian.</p>
              <p>Bảng màu trung tính (trắng ngà, be, xám, nâu, đen) giúp bạn dễ dàng phối hợp giữa các món trong tủ đồ mà không cần chạy theo xu hướng ngắn hạn.</p>
              <p>Hỗ trợ kiểm tra hàng khi nhận, đổi size/mẫu trong 7 ngày và miễn phí vận chuyển cho đơn từ 500.000₫.</p>
            </div>
          </Reveal>
          <Reveal delay={0.24}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn btn-solid">Xem tất cả sản phẩm</Link>
              <Link href="/shop?inStock=1" className="btn btn-ghost">Sản phẩm còn hàng</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="container-x mt-20">
          <SectionHead eyebrow="Khách hàng nói gì" title="Đánh giá thực tế" />
          <div className="grid gap-6 md:grid-cols-3">
            {reviews.map((r, i) => (
              <Reveal key={r.id} delay={i * 0.08}>
                <figure className="border border-line bg-paper-2/50 p-7">
                  <Stars value={r.rating} />
                  <blockquote className="mt-4 text-[0.98rem] leading-relaxed">{r.body}</blockquote>
                  <figcaption className="mt-5 text-xs text-mute">
                    {r.user.name} · <Link className="u-link" href={`/product/${r.product.slug}`}>{r.product.name}</Link>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
