"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Heart, Eye, ShoppingBag, Check } from "lucide-react";
import type { ProductCard } from "@/lib/services/catalog";
import { Img } from "../ui/Img";
import { Price } from "../ui/Price";
import { Stars } from "../ui/Stars";
import { useShop } from "./ShopProvider";

export function ProductCardView({ p, priority }: { p: ProductCard; priority?: boolean }) {
  const { addToCart, wishlist, toggleWishlist, setQuickView } = useShop();
  const [added, setAdded] = useState(false);
  const liked = wishlist.has(p.id);
  const buyable = p.priceMinor != null && p.variantId && p.stock > 0;
  const onSale = p.compareAtMinor != null;

  async function add() {
    if (!p.variantId) return;
    if (await addToCart(p.variantId, 1)) { setAdded(true); setTimeout(() => setAdded(false), 1600); }
  }

  return (
    <article className="group relative">
      <div className="card-img">
        <Link href={`/product/${p.slug}`} aria-label={p.name} className="block h-full w-full">
          <Img src={p.image} alt={p.name} eager={priority} />
          {p.image2 ? <Img src={p.image2} alt="" className="img-2" /> : null}
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          {p.dataStatus === "DEMO" && <span className="bg-clay px-2 py-1 text-[0.65rem] uppercase tracking-widest text-paper">Demo</span>}
          {onSale && <span className="bg-ink px-2 py-1 text-[0.65rem] uppercase tracking-widest text-paper">Giảm giá</span>}
          {p.isBestSeller && <span className="bg-olive px-2 py-1 text-[0.65rem] uppercase tracking-widest text-paper">Bán chạy</span>}
          {p.isNew && <span className="bg-white-soft px-2 py-1 text-[0.65rem] uppercase tracking-widest text-ink">Mới</span>}
        </div>
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={() => toggleWishlist(p.id)}
          aria-pressed={liked}
          aria-label={liked ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích"}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white-soft/90 transition-colors hover:bg-white-soft"
        >
          <motion.span key={String(liked)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}>
            <Heart size={16} className={liked ? "fill-clay text-clay" : "text-ink"} />
          </motion.span>
        </motion.button>
        <div className="absolute inset-x-3 bottom-3 flex translate-y-3 gap-2 opacity-0 transition-all duration-500 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 max-md:translate-y-0 max-md:opacity-100">
          <button onClick={add} disabled={!buyable} className="btn btn-solid flex-1 !px-3 !py-3" aria-label={`Thêm ${p.name} vào giỏ`}>
            {added ? <Check size={15} /> : <ShoppingBag size={15} />}
            <span className="max-sm:hidden">{!buyable ? (p.priceMinor == null ? "Chưa có giá" : "Hết hàng") : added ? "Đã thêm" : "Thêm vào giỏ"}</span>
          </button>
          <button onClick={() => setQuickView(p)} className="btn btn-ghost !bg-white-soft/90 !px-3 !py-3 hover:!bg-ink" aria-label={`Xem nhanh ${p.name}`}>
            <Eye size={15} />
          </button>
        </div>
      </div>
      <div className="mt-4 transition-transform duration-500 group-hover:-translate-y-0.5">
        {p.brand && <p className="eyebrow mb-1">{p.brand}</p>}
        <h3 className="text-[1.05rem] leading-snug"><Link href={`/product/${p.slug}`} className="u-link">{p.name}</Link></h3>
        <div className="mt-1 flex items-center justify-between text-sm">
          <Price minor={p.priceMinor} compareAt={p.compareAtMinor} currency={p.currency} />
          {p.reviewCount > 0 && p.rating != null ? <span className="flex items-center gap-1 text-xs text-mute"><Stars value={p.rating} size={11} />({p.reviewCount})</span> : null}
        </div>
        {p.quantityLabel && <p className="mt-0.5 text-xs text-mute">{p.quantityLabel}</p>}
      </div>
    </article>
  );
}
