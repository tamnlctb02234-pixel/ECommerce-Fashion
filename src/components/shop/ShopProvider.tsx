"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { CartView } from "@/lib/services/cart";
import type { ProductCard } from "@/lib/services/catalog";

type Toast = { id: number; text: string; kind: "ok" | "error" };
type SessionUser = { id: string; name: string; role: "CUSTOMER" | "ADMIN" } | null;

type Ctx = {
  user: SessionUser;
  cart: CartView | null;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (variantId: string, quantity?: number, opts?: { open?: boolean }) => Promise<boolean>;
  updateLine: (itemId: string, quantity: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => Promise<void>;
  wishlist: Set<string>;
  toggleWishlist: (productId: string) => Promise<void>;
  toast: (text: string, kind?: Toast["kind"]) => void;
  quickView: ProductCard | null;
  setQuickView: (p: ProductCard | null) => void;
};

const ShopCtx = createContext<Ctx | null>(null);
export const useShop = () => {
  const c = useContext(ShopCtx);
  if (!c) throw new Error("useShop phải nằm trong ShopProvider");
  return c;
};

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({ error: "Phản hồi không hợp lệ" }));
  return { ok: res.ok, data };
}

export function ShopProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartView | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [quickView, setQuickView] = useState<ProductCard | null>(null);

  const toast = useCallback((text: string, kind: Toast["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const refreshCart = useCallback(async () => {
    const r = await api<CartView>("/api/cart");
    if (r.ok) setCart(r.data);
  }, []);

  useEffect(() => {
    refreshCart();
    if (user) api<{ ids: string[] }>("/api/wishlist").then((r) => r.ok && setWishlist(new Set(r.data.ids)));
  }, [refreshCart, user]);

  const addToCart: Ctx["addToCart"] = useCallback(
    async (variantId, quantity = 1, opts) => {
      const r = await api<CartView>("/api/cart", { method: "POST", body: JSON.stringify({ variantId, quantity }) });
      if (!r.ok) { toast(r.data.error ?? "Không thể thêm vào giỏ", "error"); return false; }
      setCart(r.data);
      toast("Đã thêm vào giỏ hàng");
      if (opts?.open !== false) setCartOpen(true);
      return true;
    },
    [toast],
  );

  const updateLine = useCallback(async (itemId: string, quantity: number) => {
    const r = await api<CartView>(`/api/cart/items/${itemId}`, { method: "PATCH", body: JSON.stringify({ quantity }) });
    if (!r.ok) toast(r.data.error ?? "Không thể cập nhật", "error");
    else setCart(r.data);
  }, [toast]);

  const applyCoupon = useCallback(async (code: string) => {
    const r = await api<CartView>("/api/cart/coupon", { method: "POST", body: JSON.stringify({ code }) });
    if (!r.ok) { toast(r.data.error ?? "Mã không hợp lệ", "error"); return false; }
    setCart(r.data); toast("Đã áp dụng mã giảm giá"); return true;
  }, [toast]);

  const removeCoupon = useCallback(async () => {
    const r = await api<CartView>("/api/cart/coupon", { method: "DELETE" });
    if (r.ok) setCart(r.data);
  }, []);

  const toggleWishlist = useCallback(async (productId: string) => {
    if (!user) {
      toast("Đăng nhập để lưu sản phẩm yêu thích", "error");
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    const r = await api<{ added: boolean }>("/api/wishlist", { method: "POST", body: JSON.stringify({ productId }) });
    if (!r.ok) { toast(r.data.error ?? "Không thể cập nhật yêu thích", "error"); return; }
    setWishlist((prev) => {
      const next = new Set(prev);
      if (r.data.added) next.add(productId); else next.delete(productId);
      return next;
    });
    toast(r.data.added ? "Đã lưu vào yêu thích" : "Đã bỏ khỏi yêu thích");
  }, [user, router, toast]);

  const value = useMemo<Ctx>(
    () => ({ user, cart, cartOpen, setCartOpen, refreshCart, addToCart, updateLine, applyCoupon, removeCoupon, wishlist, toggleWishlist, toast, quickView, setQuickView }),
    [user, cart, cartOpen, refreshCart, addToCart, updateLine, applyCoupon, removeCoupon, wishlist, toggleWishlist, toast, quickView],
  );

  return (
    <ShopCtx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto flex items-center gap-2 bg-ink px-5 py-3 text-sm text-paper shadow-xl">
              {t.kind === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} className="text-clay" />} {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ShopCtx.Provider>
  );
}
