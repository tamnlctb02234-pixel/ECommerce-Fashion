import { notFound } from "next/navigation";
import Link from "next/link";
import { getOrderForViewer } from "@/lib/services/orders";
import { OrderView } from "@/components/shop/OrderView";

export const metadata = { title: "Đơn hàng", robots: { index: false } };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ t?: string }> }) {
  const o = await getOrderForViewer((await params).code, (await searchParams).t);
  if (!o) notFound();
  return (
    <div className="container-x py-14">
      <p className="eyebrow mb-3">Cảm ơn bạn đã đặt hàng</p>
      <h1 className="text-5xl">Đơn hàng {o.code}</h1>
      <p className="mb-12 mt-3 max-w-xl text-ink-2">Đơn hàng đã được ghi nhận với hình thức thanh toán khi nhận hàng. Bạn chưa bị trừ tiền. Hãy lưu lại mã đơn hàng.</p>
      <OrderView o={o} />
      <Link href="/shop" className="btn btn-ghost mt-12">Tiếp tục mua sắm</Link>
    </div>
  );
}
