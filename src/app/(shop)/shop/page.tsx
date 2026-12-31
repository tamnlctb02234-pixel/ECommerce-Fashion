import Link from "next/link";
import type { Metadata } from "next";
import { listProducts, listingFacets } from "@/lib/services/catalog";
import { listingQuerySchema } from "@/lib/validation/schemas";
import { ProductCardView } from "@/components/shop/ProductCardView";
import { ListingFilters } from "@/components/shop/ListingFilters";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";

export const metadata: Metadata = { title: "Cửa hàng", alternates: { canonical: "/shop" } };

type SP = Record<string, string | string[] | undefined>;

export default async function ShopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = listingQuerySchema.safeParse(raw);
  const q = parsed.success ? parsed.data : listingQuerySchema.parse({});
  const [res, facets] = await Promise.all([listProducts(q), listingFacets()]);
  const pages = Math.max(1, Math.ceil(res.total / res.pageSize));

  const href = (page: number) => {
    const p = new URLSearchParams(Object.entries(raw).filter(([, v]) => v) as [string, string][]);
    p.set("page", String(page));
    return `/shop?${p.toString()}`;
  };

  return (
    <div className="container-x py-14">
      <header className="mb-12">
        <p className="eyebrow mb-3">Cửa hàng</p>
        <h1 className="text-[clamp(2.2rem,5vw,4rem)] leading-none">{q.q ? `Kết quả cho “${q.q}”` : "Tất cả sản phẩm"}</h1>
      </header>
      <div className="grid gap-12 lg:grid-cols-[240px_1fr]">
        <ListingFilters part="sidebar" facets={facets} total={res.total} />
        <div>
          <ListingFilters part="toolbar" facets={facets} total={res.total} />
          {res.items.length === 0 ? (
            <div className="border border-dashed border-line p-12 text-center">
              <p className="font-display text-2xl">Không có sản phẩm phù hợp</p>
              <p className="mt-2 text-sm text-mute">Thử bỏ bớt bộ lọc hoặc tìm với từ khóa khác.</p>
              <Link href="/shop" className="btn btn-ghost mt-6">Xóa bộ lọc</Link>
            </div>
          ) : (
            <Stagger key={JSON.stringify(raw)} className="grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3">
              {res.items.map((p, i) => <StaggerItem key={p.id}><ProductCardView p={p} priority={i < 3} /></StaggerItem>)}
            </Stagger>
          )}
          {pages > 1 && (
            <nav aria-label="Phân trang" className="mt-16 flex flex-wrap items-center justify-center gap-2 text-sm">
              {res.page > 1 && <Link className="btn btn-ghost !px-4 !py-2" href={href(res.page - 1)} rel="prev">Trước</Link>}
              {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => Math.abs(n - res.page) <= 2 || n === 1 || n === pages).map((n) => (
                <Link key={n} href={href(n)} aria-current={n === res.page ? "page" : undefined} className={`grid h-10 w-10 place-items-center border ${n === res.page ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>{n}</Link>
              ))}
              {res.page < pages && <Link className="btn btn-ghost !px-4 !py-2" href={href(res.page + 1)} rel="next">Sau</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
