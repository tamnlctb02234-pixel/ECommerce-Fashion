"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Minus, Plus } from "lucide-react";
import { useShop } from "./ShopProvider";

export function ProductBuy({ productId, variantId, stock, hasPrice }: { productId: string; variantId: string | null; stock: number; hasPrice: boolean }) {
  const { addToCart, wishlist, toggleWishlist } = useShop();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const can = hasPrice && !!variantId && stock > 0;
  const liked = wishlist.has(productId);

  return (
    <div className="space-y-5">
      <p className="text-sm" aria-live="polite">
        {!hasPrice ? "Chưa có giá xác thực — chưa thể mua." : stock <= 0 ? "Hết hàng" : stock <= 5 ? `Chỉ còn ${stock} sản phẩm` : "Còn hàng"}
      </p>
      <div className="flex items-center gap-4">
        <div className="flex items-center border border-line">
          <button aria-label="Giảm số lượng" className="grid h-12 w-12 place-items-center" disabled={!can} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={14} /></button>
          <span className="w-10 text-center" aria-live="polite">{qty}</span>
          <button aria-label="Tăng số lượng" className="grid h-12 w-12 place-items-center" disabled={!can} onClick={() => setQty((q) => Math.min(stock, q + 1))}><Plus size={14} /></button>
        </div>
        <button className="btn btn-solid flex-1" disabled={!can || busy} onClick={async () => { setBusy(true); await addToCart(variantId!, qty); setBusy(false); }}>Thêm vào giỏ</button>
        <button aria-label={liked ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích"} aria-pressed={liked} onClick={() => toggleWishlist(productId)} className="grid h-12 w-12 place-items-center border border-line transition-colors hover:border-ink">
          <Heart size={18} className={liked ? "fill-clay text-clay" : ""} />
        </button>
      </div>
      <button className="btn btn-ghost w-full" disabled={!can || busy} onClick={async () => { setBusy(true); const ok = await addToCart(variantId!, qty, { open: false }); setBusy(false); if (ok) router.push("/checkout"); }}>Mua ngay</button>
    </div>
  );
}
