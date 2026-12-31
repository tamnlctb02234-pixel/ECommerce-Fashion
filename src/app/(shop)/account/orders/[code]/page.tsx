import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getOrderForViewer } from "@/lib/services/orders";
import { OrderView } from "@/components/shop/OrderView";
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  await requireUser();
  const o = await getOrderForViewer((await params).code);
  if (!o) notFound();
  return <><h2 className="mb-8 text-3xl">Đơn hàng {o.code}</h2><OrderView o={o} /></>;
}
