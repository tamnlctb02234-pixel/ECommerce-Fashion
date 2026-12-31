import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal, Stagger, StaggerItem } from "../motion/Reveal";
import { ProductCardView } from "../shop/ProductCardView";
import type { ProductCard } from "@/lib/services/catalog";

export function SectionHead({ eyebrow, title, href, linkLabel = "Xem tất cả" }: { eyebrow: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <Reveal className="mb-8 flex items-end justify-between gap-6">
      <div>
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className="text-[clamp(1.9rem,3.6vw,3.2rem)] leading-none">{title}</h2>
      </div>
      {href && <Link href={href} className="u-link text-xs uppercase tracking-[0.18em]">{linkLabel}</Link>}
    </Reveal>
  );
}

export function ProductRow({ eyebrow, title, items, href }: { eyebrow: string; title: string; items: ProductCard[]; href?: string }) {
  if (items.length === 0) return null;
  return (
    <section className="container-x mt-20">
      <SectionHead eyebrow={eyebrow} title={title} href={href} />
      <Stagger className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3">
        {items.slice(0, 6).map((p) => <StaggerItem key={p.id}><ProductCardView p={p} /></StaggerItem>)}
      </Stagger>
    </section>
  );
}

export function Wrap({ children }: { children: ReactNode }) { return <>{children}</>; }
