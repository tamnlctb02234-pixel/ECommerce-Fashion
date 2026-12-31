import { requireUser } from "@/lib/auth/session";
import { wishlistProductIds } from "@/lib/services/engagement";
import { productsByIds } from "@/lib/services/catalog";
import { ProductCardView } from "@/components/shop/ProductCardView";
export default async function Page() {
  const items = await productsByIds(await wishlistProductIds((await requireUser()).id));
  if (!items.length) return <p className="text-mute">Chưa có sản phẩm yêu thích.</p>;
  return <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{items.map((p) => <ProductCardView key={p.id} p={p} />)}</div>;
}
