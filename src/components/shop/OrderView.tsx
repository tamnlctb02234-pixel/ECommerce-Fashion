import { formatMoney } from "@/lib/money";
import { Img } from "../ui/Img";

type Order = { code: string; status: string; createdAt: Date; email: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; postcode: string | null; currency: string; subtotalMinor: number; discountMinor: number; shippingMinor: number; totalMinor: number; shippingMethod: string; items: { id: string; productName: string; variantLabel: string; imageUrl: string | null; unitMinor: number; quantity: number }[]; payment: { method: string; status: string } | null };

const STATUS: Record<string, string> = { PENDING: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", SHIPPING: "Đang giao", DELIVERED: "Đã giao", CANCELLED: "Đã hủy" };
const PAY: Record<string, string> = { PENDING: "Chưa thanh toán", PAID: "Đã thanh toán", FAILED: "Không thành công", REFUNDED: "Đã hoàn tiền" };
export const statusLabel = (s: string) => STATUS[s] ?? s;

export function OrderView({ o }: { o: Order }) {
  const m = (n: number) => formatMoney(n, o.currency);
  return (
    <div className="grid gap-10 md:grid-cols-12">
      <ul className="divide-y divide-line border-y border-line md:col-span-7">
        {o.items.map((i) => (
          <li key={i.id} className="flex gap-4 py-5"><div className="card-img !aspect-square w-20 shrink-0"><Img src={i.imageUrl} alt={i.productName} /></div>
            <div className="flex-1 text-sm"><p>{i.productName}</p><p className="text-mute">{i.variantLabel} × {i.quantity}</p></div><p className="text-sm">{m(i.unitMinor * i.quantity)}</p></li>
        ))}
      </ul>
      <div className="space-y-6 text-sm md:col-span-5">
        <div><p className="eyebrow mb-2">Trạng thái</p><p>{statusLabel(o.status)} · {o.payment ? `${o.payment.method === "COD" ? "COD" : "Thẻ"} — ${PAY[o.payment.status]}` : ""}</p></div>
        <div><p className="eyebrow mb-2">Giao tới</p><p>{o.fullName}<br />{[o.line1, o.line2, o.city, o.postcode].filter(Boolean).join(", ")}<br />{o.phone} · {o.email}</p></div>
        <dl className="space-y-2 border-t border-line pt-4">
          <div className="flex justify-between"><dt>Tạm tính</dt><dd>{m(o.subtotalMinor)}</dd></div>
          {o.discountMinor > 0 && <div className="flex justify-between"><dt>Giảm giá</dt><dd>−{m(o.discountMinor)}</dd></div>}
          <div className="flex justify-between"><dt>Vận chuyển ({o.shippingMethod === "express" ? "nhanh" : "tiêu chuẩn"})</dt><dd>{o.shippingMinor ? m(o.shippingMinor) : "Miễn phí"}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-base"><dt>Tổng cộng</dt><dd>{m(o.totalMinor)}</dd></div>
        </dl>
      </div>
    </div>
  );
}
