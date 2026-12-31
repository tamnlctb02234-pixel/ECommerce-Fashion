"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { TextReveal, Parallax, Magnetic } from "../motion/Reveal";
import { Img } from "../ui/Img";

type Banner = { eyebrow: string | null; title: string; subtitle: string | null; ctaLabel: string | null; ctaHref: string | null; imageUrl: string | null };

export function Hero({ banner, images, siteName }: { banner: Banner | null; images: { src: string; alt: string }[]; siteName: string }) {
  const title = banner?.title ?? "Thời trang tối giản cho mọi ngày";
  const sub = banner?.subtitle ?? "Thiết kế tinh gọn, chất liệu bền đẹp, bảng màu trung tính dễ phối từ công sở đến cuối tuần.";
  const cta = { label: banner?.ctaLabel ?? "Mua sắm ngay", href: banner?.ctaHref ?? "/shop" };
  const pics = banner?.imageUrl ? [{ src: banner.imageUrl, alt: banner.title }] : images.slice(0, 3);

  return (
    <section className="container-x grid min-h-[540px] items-center gap-10 py-10 lg:grid-cols-12 lg:py-14">
      <div className="lg:col-span-5">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.8 }} className="eyebrow mb-4">{banner?.eyebrow ?? siteName}</motion.p>
        <h1 className="text-[clamp(2.4rem,5.2vw,4.6rem)] leading-[1.03]"><TextReveal text={title} delay={0.25} /></h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.8 }} className="mt-6 max-w-md text-[1rem] leading-relaxed text-ink-2">{sub}</motion.p>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.8 }} className="mt-8 flex flex-wrap gap-3">
          <Magnetic><Link href={cta.href} className="btn btn-solid">{cta.label}</Link></Magnetic>
          <Link href="/shop?sort=newest" className="btn btn-ghost">Hàng mới về</Link>
        </motion.div>
      </div>
      <div className="relative lg:col-span-7">
        {pics.length === 0 ? (
          <div className="grid aspect-[16/10] place-items-center bg-paper-2 p-10 text-center text-sm text-mute">Chưa có ảnh banner.</div>
        ) : pics.length === 1 ? (
          <motion.div initial={{ clipPath: "inset(0 0 100% 0)" }} animate={{ clipPath: "inset(0 0 0% 0)" }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} className="card-img !aspect-[16/10] overflow-hidden shadow-[0_24px_50px_-28px_rgba(0,0,0,0.28)]">
            <Img src={pics[0].src} alt={pics[0].alt} eager />
          </motion.div>
        ) : (
          <div className="relative mx-auto aspect-[5/5] max-w-[580px]">
            {pics.map((p, i) => (
              <Parallax key={p.src} offset={24 + i * 20} className={["absolute left-0 top-0 w-[58%]", "absolute right-0 top-[18%] w-[48%]", "absolute bottom-0 left-[22%] w-[42%]"][i]}>
                <motion.div initial={{ clipPath: "inset(100% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} transition={{ duration: 1.1, delay: 0.35 + i * 0.15, ease: [0.16, 1, 0.3, 1] }} className="card-img shadow-[0_24px_50px_-28px_rgba(0,0,0,0.3)]">
                  <Img src={p.src} alt={p.alt} eager />
                </motion.div>
              </Parallax>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
