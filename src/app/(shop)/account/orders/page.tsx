import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { ordersOfUser } from "@/lib/services/orders";
import { formatMoney } from "@/lib/money";
import { statusLabel } from "@/components/shop/OrderView";
export default async function Page() {
  const orders = await ordersOfUser((await requireUser()).id);
  if (!orders.length) return <p className="text-mute">Bạn chưa có đơn hàng nào. <Link href="/shop" className="u-link">Mua sắm ngay</Link></p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((o) => (
        <li key={o.id}><Link href={`/account/orders/${o.code}`} className="flex items-center justify-between gap-4 py-5 text-sm transition-colors hover:bg-paper-2">
          <span><b className="font-medium">{o.code}</b><span className="block text-mute">{o.createdAt.toLocaleDateString("vi-VN")} · {o.items.length} mục</span></span>
          <span>{statusLabel(o.status)}</span><span>{formatMoney(o.totalMinor, o.currency)}</span></Link></li>
      ))}
    </ul>
  );
}
