"use client";
import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, Minus, Plus, Trash2 } from "lucide-react";
import { useShop } from "./ShopProvider";
import { Img } from "../ui/Img";
import { formatMoney } from "@/lib/money";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateLine } = useShop();
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCartOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [cartOpen, setCartOpen]);

  const lines = cart?.lines ?? [];
  const remaining = cart ? Math.max(0, cart.freeShippingOverMinor - cart.subtotalMinor) : 0;
  const progress = cart && cart.freeShippingOverMinor > 0 ? Math.min(100, (cart.subtotalMinor / cart.freeShippingOverMinor) * 100) : 0;

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-[90]">
          <motion.button aria-label="Đóng giỏ hàng" className="absolute inset-0 bg-ink/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Giỏ hàng" className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-paper shadow-2xl"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}>
            <header className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="text-xl">Giỏ hàng {cart && cart.itemCount > 0 ? `(${cart.itemCount})` : ""}</h2>
              <button onClick={() => setCartOpen(false)} aria-label="Đóng" className="grid h-9 w-9 place-items-center"><X size={18} /></button>
            </header>
            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-5 p-8 text-center">
                <p className="font-display text-2xl">Giỏ hàng đang trống</p>
                <Link href="/shop" onClick={() => setCartOpen(false)} className="btn btn-solid">Khám phá cửa hàng</Link>
              </div>
            ) : (
              <>
                {cart && cart.freeShippingOverMinor > 0 && (
                  <div className="border-b border-line px-6 py-4 text-sm">
                    <p>{remaining > 0 ? <>Mua thêm <b>{formatMoney(remaining, cart.currency)}</b> để được miễn phí vận chuyển tiêu chuẩn</> : "Bạn được miễn phí vận chuyển tiêu chuẩn"}</p>
                    <div className="mt-2 h-[3px] bg-line"><motion.div className="h-full bg-olive" animate={{ width: `${progress}%` }} transition={{ duration: 0.6 }} /></div>
                  </div>
                )}
                <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
                  {lines.map((l) => (
                    <li key={l.id} className="flex gap-4 py-5">
                      <Link href={`/product/${l.slug}`} onClick={() => setCartOpen(false)} className="card-img !aspect-square w-20 shrink-0"><Img src={l.image} alt={l.name} /></Link>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <Link href={`/product/${l.slug}`} onClick={() => setCartOpen(false)} className="line-clamp-2 text-sm leading-snug">{l.name}</Link>
                        <p className="text-xs text-mute">{l.variantLabel}</p>
                        {l.problem && <p className="err">{l.problem}</p>}
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="flex items-center border border-line">
                            <button aria-label="Giảm" className="grid h-8 w-8 place-items-center" onClick={() => updateLine(l.id, l.quantity - 1)}><Minus size={13} /></button>
                            <span className="w-7 text-center text-sm" aria-live="polite">{l.quantity}</span>
                            <button aria-label="Tăng" className="grid h-8 w-8 place-items-center" onClick={() => updateLine(l.id, l.quantity + 1)}><Plus size={13} /></button>
                          </div>
                          <span className="text-sm">{formatMoney(l.lineMinor, cart!.currency)}</span>
                        </div>
                      </div>
                      <button aria-label={`Xóa ${l.name}`} className="self-start text-mute transition-colors hover:text-clay" onClick={() => updateLine(l.id, 0)}><Trash2 size={15} /></button>
                    </li>
                  ))}
                </ul>
                <footer className="border-t border-line p-6">
                  <div className="mb-1 flex justify-between text-sm"><span>Tạm tính</span><span>{formatMoney(cart!.subtotalMinor, cart!.currency)}</span></div>
                  {cart!.discountMinor > 0 && <div className="mb-1 flex justify-between text-sm text-olive"><span>Giảm giá ({cart!.coupon?.code})</span><span>−{formatMoney(cart!.discountMinor, cart!.currency)}</span></div>}
                  <p className="mb-4 text-xs text-mute">Phí vận chuyển tính ở bước thanh toán.</p>
                  <div className="grid gap-2">
                    <Link href="/checkout" onClick={() => setCartOpen(false)} className="btn btn-solid">Thanh toán</Link>
                    <Link href="/cart" onClick={() => setCartOpen(false)} className="btn btn-ghost">Xem giỏ hàng</Link>
                  </div>
                </footer>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
