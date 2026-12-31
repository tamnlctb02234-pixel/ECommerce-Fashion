"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from "motion/react";
import { Search, Heart, ShoppingBag, User, Menu, X, ChevronDown } from "lucide-react";
import { useShop } from "./ShopProvider";
import { Img } from "../ui/Img";
import { Price } from "../ui/Price";
import type { ProductCard } from "@/lib/services/catalog";

type Cat = { name: string; slug: string; count: number };

export function Header({ categories, siteName, announcement }: { categories: Cat[]; siteName: string; announcement: string | null }) {
  const { user, cart, setCartOpen, wishlist } = useShop();
  const router = useRouter();
  const pathname = usePathname();
  const [mega, setMega] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setHidden(y > 200 && y > (scrollY.getPrevious() ?? 0) && !mega));

  useEffect(() => { setMobile(false); setMega(false); setSearchOpen(false); }, [pathname]);

  const count = cart?.itemCount ?? 0;

  return (
    <>
      {announcement && <div className="bg-ink px-4 py-2 text-center text-[0.72rem] uppercase tracking-[0.2em] text-paper">{announcement}</div>}
      <motion.header animate={{ y: hidden ? "-100%" : 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur-md" onMouseLeave={() => setMega(false)}>
        <div className="container-x flex h-[68px] items-center justify-between gap-6">
          <button className="md:hidden" aria-label="Mở menu" onClick={() => setMobile(true)}><Menu size={22} /></button>
          <nav aria-label="Điều hướng chính" className="hidden items-center gap-9 text-[0.78rem] uppercase tracking-[0.16em] md:flex">
            <Link href="/shop" className="u-link" aria-current={pathname === "/shop" ? "page" : undefined}>Cửa hàng</Link>
            <button className="u-link flex items-center gap-1 uppercase tracking-[0.16em]" aria-expanded={mega} aria-controls="mega" onMouseEnter={() => setMega(true)} onFocus={() => setMega(true)} onClick={() => setMega((v) => !v)}>
              Danh mục <ChevronDown size={13} className={`transition-transform duration-300 ${mega ? "rotate-180" : ""}`} />
            </button>
            <Link href="/#story" className="u-link">Câu chuyện</Link>
          </nav>
          <Link href="/" className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-[1.45rem] tracking-tight max-sm:text-[1.1rem]" aria-label={`${siteName} — trang chủ`}>{siteName}</Link>
          <div className="flex items-center gap-1 sm:gap-3">
            <button aria-label="Tìm kiếm" onClick={() => setSearchOpen(true)} className="grid h-10 w-9 place-items-center"><Search size={19} /></button>
            <Link href={user ? "/account/wishlist" : "/login?next=/account/wishlist"} aria-label="Yêu thích" className="relative grid h-10 w-10 place-items-center max-sm:hidden">
              <Heart size={19} />{wishlist.size > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-clay" />}
            </Link>
            <Link href={user ? "/account" : "/login"} aria-label={user ? "Tài khoản" : "Đăng nhập"} className="grid h-10 w-10 place-items-center"><User size={19} /></Link>
            {user?.role === "ADMIN" && (
              <Link href="/admin" className="hidden rounded-full border border-ink/20 bg-ink px-3 py-1.5 text-[0.68rem] uppercase tracking-[0.14em] text-paper transition-colors hover:bg-olive sm:inline-flex">
                Admin
              </Link>
            )}
            <button aria-label={`Giỏ hàng, ${count} sản phẩm`} onClick={() => setCartOpen(true)} className="relative grid h-10 w-10 place-items-center">
              <ShoppingBag size={19} />
              <AnimatePresence mode="popLayout">
                {count > 0 && (
                  <motion.span key={count} initial={{ scale: 0.4, y: -6 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.4 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}
                    className="absolute right-0 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-clay px-1 text-[0.65rem] text-paper">{count}</motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mega && (
            <motion.div id="mega" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="absolute inset-x-0 top-full hidden border-b border-line bg-paper md:block">
              <div className="container-x grid grid-cols-12 gap-10 py-10">
                <div className="col-span-8">
                  <p className="eyebrow mb-5">Mua theo danh mục</p>
                  {categories.length === 0 ? <p className="text-sm text-mute">Chưa có danh mục nào có sản phẩm.</p> : (
                    <ul className="grid grid-cols-2 gap-x-10 gap-y-3 font-display text-2xl">
                      {categories.map((c) => (
                        <li key={c.slug}><Link href={`/shop?category=${c.slug}`} className="u-link">{c.name}</Link> <sup className="font-sans text-xs text-mute">{c.count}</sup></li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="col-span-4 border-l border-line pl-10 text-sm text-ink-2">
                  <p className="eyebrow mb-5">Khám phá</p>
                  <ul className="space-y-3">
                    <li><Link href="/shop?sort=newest" className="u-link">Hàng mới về</Link></li>
                    <li><Link href="/shop?sort=bestseller" className="u-link">Bán chạy nhất</Link></li>
                    <li><Link href="/shop?inStock=1" className="u-link">Còn hàng</Link></li>
                  </ul>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <AnimatePresence>
        {mobile && (
          <motion.div className="fixed inset-0 z-[85] bg-paper" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <div className="flex h-[68px] items-center justify-between px-5">
              <span className="font-display text-xl">{siteName}</span>
              <button aria-label="Đóng menu" onClick={() => setMobile(false)}><X size={22} /></button>
            </div>
            <nav className="flex flex-col gap-5 px-5 pt-6 font-display text-3xl" aria-label="Menu di động">
              <Link href="/shop">Cửa hàng</Link>
              {categories.map((c) => <Link key={c.slug} href={`/shop?category=${c.slug}`} className="text-2xl text-ink-2">{c.name}</Link>)}
              <Link href="/#story">Câu chuyện</Link>
              <Link href={user ? "/account/wishlist" : "/login"}>Yêu thích</Link>
              <Link href={user ? "/account" : "/login"}>{user ? "Tài khoản" : "Đăng nhập"}</Link>
              {user?.role === "ADMIN" && <Link href="/admin" className="text-clay">Quản trị (Admin)</Link>}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} onSubmit={(q) => { setSearchOpen(false); router.push(`/shop?q=${encodeURIComponent(q)}`); }} />
    </>
  );
}

function SearchOverlay({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (q: string) => void }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ProductCard[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (q.trim().length < 2) { setItems([]); return; }
    setLoading(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        if (r.ok) setItems((await r.json()).items);
      } catch { /* bị hủy */ } finally { setLoading(false); }
    }, 220);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Tìm kiếm" className="fixed inset-0 z-[95] bg-paper" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="container-x pt-8">
            <div className="flex justify-end"><button aria-label="Đóng tìm kiếm" onClick={onClose}><X size={24} /></button></div>
            <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) onSubmit(q.trim()); }} className="mx-auto mt-10 max-w-3xl" role="search">
              <label htmlFor="site-search" className="eyebrow">Tìm sản phẩm, thương hiệu, danh mục</label>
              <input id="site-search" ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ví dụ: áo sơ mi, blazer, túi tote, kính mát" className="field !border-ink font-display !text-4xl" autoComplete="off" />
            </form>
            <div className="mx-auto mt-8 max-w-3xl" aria-live="polite">
              {loading && <p className="text-sm text-mute">Đang tìm…</p>}
              {!loading && q.trim().length >= 2 && items.length === 0 && <p className="text-sm text-mute">Không tìm thấy sản phẩm khớp với “{q}”.</p>}
              <ul className="divide-y divide-line">
                {items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/product/${p.slug}`} className="flex items-center gap-4 py-3" onClick={onClose}>
                      <div className="card-img !aspect-square w-14 shrink-0"><Img src={p.image} alt="" /></div>
                      <div className="flex-1"><p>{p.name}</p><p className="text-xs text-mute">{p.brand}</p></div>
                      <Price minor={p.priceMinor} currency={p.currency} className="text-sm" />
                    </Link>
                  </li>
                ))}
              </ul>
              {items.length > 0 && <button className="btn btn-ghost mt-6" onClick={() => onSubmit(q.trim())}>Xem tất cả kết quả</button>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
