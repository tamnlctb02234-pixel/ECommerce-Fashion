"use client";
import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useShop } from "./ShopProvider";
import { Img } from "../ui/Img";
import { Price } from "../ui/Price";

export function QuickView() {
  const { quickView: p, setQuickView, addToCart } = useShop();
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setQuickView(null);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [p, setQuickView]);

  const buyable = p && p.priceMinor != null && p.variantId && p.stock > 0;
  return (
    <AnimatePresence>
      {p && (
        <motion.div className="fixed inset-0 z-[80] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Đóng" onClick={() => setQuickView(null)} className="absolute inset-0 bg-ink/50 backdrop-blur-sm" />
          <motion.div role="dialog" aria-modal="true" aria-label={`Xem nhanh ${p.name}`} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="relative grid w-full max-w-3xl bg-paper md:grid-cols-2">
            <button onClick={() => setQuickView(null)} aria-label="Đóng" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white-soft"><X size={16} /></button>
            <div className="card-img !aspect-square md:!aspect-auto"><Img src={p.image} alt={p.name} /></div>
            <div className="flex flex-col justify-center gap-4 p-8">
              {p.brand && <p className="eyebrow">{p.brand}</p>}
              <h2 className="text-2xl leading-tight">{p.name}</h2>
              <Price minor={p.priceMinor} compareAt={p.compareAtMinor} currency={p.currency} className="text-lg" />
              {p.quantityLabel && <p className="text-sm text-mute">{p.quantityLabel}</p>}
              <p className="text-sm text-ink-2">{p.stock > 0 && p.priceMinor != null ? `Còn ${p.stock} sản phẩm` : p.priceMinor == null ? "Chưa có giá xác thực — chưa thể mua." : "Hết hàng"}</p>
              <div className="flex gap-3 pt-2">
                <button className="btn btn-solid flex-1" disabled={!buyable} onClick={async () => { if (p.variantId && (await addToCart(p.variantId, 1))) setQuickView(null); }}>Thêm vào giỏ</button>
                <Link href={`/product/${p.slug}`} onClick={() => setQuickView(null)} className="btn btn-ghost">Chi tiết</Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
