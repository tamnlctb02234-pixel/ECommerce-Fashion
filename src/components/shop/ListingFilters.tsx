"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Stars } from "../ui/Stars";

type Facets = {
  categories: { name: string; slug: string; _count: { products: number } }[];
  brands: { name: string; slug: string; _count: { products: number } }[];
  nutri: string[];
};

export function ListingFilters({ facets, total, part }: { facets: Facets; total: number; part: "sidebar" | "toolbar" }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [min, setMin] = useState(sp.get("minPrice") ?? "");
  const [max, setMax] = useState(sp.get("maxPrice") ?? "");

  function push(mut: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("page");
    start(() => router.push(`${path}?${p.toString()}`, { scroll: false }));
  }
  const toggleMulti = (key: string, v: string) => push((p) => {
    const cur = new Set((p.get(key) ?? "").split(",").filter(Boolean));
    cur.has(v) ? cur.delete(v) : cur.add(v);
    cur.size ? p.set(key, [...cur].join(",")) : p.delete(key);
  });
  const set = (k: string, v: string | null) => push((p) => (v ? p.set(k, v) : p.delete(k)));
  const has = (k: string, v: string) => (sp.get(k) ?? "").split(",").includes(v);
  const activeCount = ["category", "brand", "nutri", "minPrice", "maxPrice", "rating", "inStock", "q"].filter((k) => sp.get(k)).length;

  const body = (
    <div className="space-y-9 text-sm">
      <fieldset>
        <legend className="eyebrow mb-3">Danh mục</legend>
        <ul className="space-y-2">
          <li><button onClick={() => set("category", null)} className={!sp.get("category") ? "font-medium" : "text-ink-2"}>Tất cả</button></li>
          {facets.categories.map((c) => (
            <li key={c.slug}><button onClick={() => set("category", c.slug)} aria-pressed={sp.get("category") === c.slug} className={`u-link ${sp.get("category") === c.slug ? "font-medium" : "text-ink-2"}`}>{c.name} <span className="text-mute">({c._count.products})</span></button></li>
          ))}
        </ul>
      </fieldset>

      {facets.brands.length > 0 && (
        <fieldset>
          <legend className="eyebrow mb-3">Thương hiệu</legend>
          <ul className="max-h-52 space-y-2 overflow-y-auto pr-2">
            {facets.brands.map((b) => (
              <li key={b.slug}><label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="accent-olive" checked={has("brand", b.slug)} onChange={() => toggleMulti("brand", b.slug)} />{b.name} <span className="text-mute">({b._count.products})</span></label></li>
            ))}
          </ul>
        </fieldset>
      )}

      <fieldset>
        <legend className="eyebrow mb-3">Khoảng giá</legend>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); push((p) => { min ? p.set("minPrice", min) : p.delete("minPrice"); max ? p.set("maxPrice", max) : p.delete("maxPrice"); }); }}>
          <div><label className="label" htmlFor="pmin">Từ (₫)</label><input id="pmin" className="field" inputMode="numeric" placeholder="200000" value={min} onChange={(e) => setMin(e.target.value)} /></div>
          <div><label className="label" htmlFor="pmax">Đến (₫)</label><input id="pmax" className="field" inputMode="numeric" placeholder="1500000" value={max} onChange={(e) => setMax(e.target.value)} /></div>
          <button className="btn btn-ghost !px-3 !py-2.5">OK</button>
        </form>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Đánh giá từ</legend>
        <ul className="space-y-2">
          {[4, 3].map((r) => (
            <li key={r}><button onClick={() => set("rating", sp.get("rating") === String(r) ? null : String(r))} aria-pressed={sp.get("rating") === String(r)} className={`flex items-center gap-2 ${sp.get("rating") === String(r) ? "font-medium" : ""}`}><Stars value={r} size={13} /> trở lên</button></li>
          ))}
        </ul>
      </fieldset>

      <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="accent-olive" checked={sp.get("inStock") === "1"} onChange={(e) => set("inStock", e.target.checked ? "1" : null)} /> Chỉ hiện còn hàng</label>

      {activeCount > 0 && <button className="u-link text-xs uppercase tracking-widest" onClick={() => { setMin(""); setMax(""); start(() => router.push(path)); }}>Xóa bộ lọc</button>}
    </div>
  );

  if (part === "sidebar") return <aside className="hidden lg:block" aria-label="Bộ lọc">{body}</aside>;

  return (
    <>
      <div className="mb-8 flex items-center justify-between gap-4">
        <button className="btn btn-ghost lg:hidden" onClick={() => setOpen(true)}><SlidersHorizontal size={15} /> Bộ lọc{activeCount ? ` (${activeCount})` : ""}</button>
        <p className="text-sm text-mute" aria-live="polite">{pending ? "Đang cập nhật…" : `${total} sản phẩm`}</p>
        <div>
          <label htmlFor="sort" className="sr-only">Sắp xếp</label>
          <select id="sort" value={sp.get("sort") ?? "newest"} onChange={(e) => set("sort", e.target.value)} className="field !w-auto cursor-pointer pr-6 text-sm">
            <option value="newest">Mới nhất</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="price_desc">Giá giảm dần</option>
            <option value="rating">Đánh giá cao</option>
            <option value="bestseller">Bán chạy</option>
          </select>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-[88] bg-paper p-6 lg:hidden" role="dialog" aria-modal="true" aria-label="Bộ lọc">
          <div className="mb-6 flex items-center justify-between"><h2 className="text-2xl">Bộ lọc</h2><button aria-label="Đóng" onClick={() => setOpen(false)}><X size={22} /></button></div>
          <div className="max-h-[calc(100svh-150px)] overflow-y-auto pb-6">{body}</div>
          <button className="btn btn-solid mt-4 w-full" onClick={() => setOpen(false)}>Xem {total} sản phẩm</button>
        </div>
      )}
    </>
  );
}
