"use client";
import { useEffect, useState } from "react";
import type { ProductCard } from "@/lib/services/catalog";
import { ProductCardView } from "./ProductCardView";

const KEY = "al_recent";

// Lưu id sản phẩm đã xem trong trình duyệt của chính người dùng; dữ liệu hiển thị lấy từ DB.
export function RecentlyViewed({ currentId }: { currentId: string }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  useEffect(() => {
    let ids: string[] = [];
    try { ids = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { ids = []; }
    const others = ids.filter((i) => i !== currentId).slice(0, 4);
    try { localStorage.setItem(KEY, JSON.stringify([currentId, ...others].slice(0, 8))); } catch { /* bỏ qua */ }
    if (!others.length) return;
    fetch(`/api/products/by-ids?ids=${others.join(",")}`).then((r) => (r.ok ? r.json() : { items: [] })).then((d) => setItems(d.items));
  }, [currentId]);
  if (!items.length) return null;
  return (
    <section className="container-x mt-28">
      <h2 className="mb-10 text-3xl">Đã xem gần đây</h2>
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{items.map((p) => <ProductCardView key={p.id} p={p} />)}</div>
    </section>
  );
}
