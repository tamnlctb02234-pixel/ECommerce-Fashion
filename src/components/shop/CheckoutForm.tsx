"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { checkoutSchema } from "@/lib/validation/schemas";
import { useShop } from "./ShopProvider";
import { formatMoney } from "@/lib/money";
import { computeTotals } from "@/lib/pricing";
import type { z } from "zod";

type FormIn = z.input<typeof checkoutSchema>;
type Defaults = Partial<FormIn>;

export function CheckoutForm({ defaults, shipping, cardEnabled }: { defaults: Defaults; shipping: { standard: number; express: number; freeOver: number }; cardEnabled: boolean }) {
  const { cart, refreshCart } = useShop();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormIn>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { country: "VN", shippingMethod: "standard", paymentMethod: "COD", ...defaults },
  });
  const method = watch("shippingMethod");

  if (!cart) return <p className="container-x py-24 text-mute">Đang tải…</p>;
  if (cart.lines.length === 0) return <div className="container-x py-28 text-center"><h1 className="text-4xl">Giỏ hàng đang trống</h1><Link href="/shop" className="btn btn-solid mt-8">Về cửa hàng</Link></div>;

  const totals = computeTotals(cart.subtotalMinor, cart.discountMinor, method ?? "standard");
  const money = (n: number) => formatMoney(n, cart.currency);

  async function onSubmit(data: FormIn) {
    setServerError(null);
    const r = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const d = await r.json();
    if (!r.ok) { setServerError(d.error ?? "Không thể đặt hàng"); await refreshCart(); return; }
    await refreshCart();
    router.push(`/order/${d.code}?t=${d.accessToken}`);
  }

  const F = ({ name, label, type = "text", auto }: { name: keyof FormIn; label: string; type?: string; auto?: string }) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} type={type} autoComplete={auto} className="field" aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-e` : undefined} {...register(name)} />
      {errors[name] && <p id={`${name}-e`} className="err" role="alert">{String(errors[name]?.message)}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="container-x grid gap-14 py-14 lg:grid-cols-12">
      <div className="space-y-12 lg:col-span-7">
        <h1 className="text-5xl">Thanh toán</h1>
        <section aria-labelledby="s1" className="space-y-6"><h2 id="s1" className="text-2xl">Liên hệ</h2>
          <F name="email" label="Email" type="email" auto="email" /><F name="phone" label="Số điện thoại" type="tel" auto="tel" /></section>
        <section aria-labelledby="s2" className="space-y-6"><h2 id="s2" className="text-2xl">Địa chỉ nhận hàng</h2>
          <F name="fullName" label="Họ tên người nhận" auto="name" /><F name="line1" label="Địa chỉ" auto="address-line1" /><F name="line2" label="Căn hộ, tòa nhà (tùy chọn)" auto="address-line2" />
          <div className="grid grid-cols-2 gap-6"><F name="city" label="Tỉnh / Thành phố" auto="address-level2" /><F name="postcode" label="Mã bưu chính" auto="postal-code" /></div>
          <input type="hidden" {...register("country")} /></section>
        <section aria-labelledby="s3"><h2 id="s3" className="mb-4 text-2xl">Vận chuyển</h2>
          {([["standard", "Tiêu chuẩn", shipping.standard, `Miễn phí khi đơn từ ${money(shipping.freeOver)}`], ["express", "Nhanh", shipping.express, "Ưu tiên giao"]] as const).map(([v, name, fee, note]) => (
            <label key={v} className="mb-3 flex cursor-pointer items-center justify-between border border-line p-4 has-[:checked]:border-ink">
              <span className="flex items-center gap-3"><input type="radio" value={v} className="accent-olive" {...register("shippingMethod")} /><span>{name}<span className="block text-xs text-mute">{note}</span></span></span>
              <span>{money(v === "standard" ? computeTotals(cart.subtotalMinor, cart.discountMinor, "standard").shippingMinor : fee)}</span>
            </label>
          ))}</section>
        <section aria-labelledby="s4"><h2 id="s4" className="mb-4 text-2xl">Thanh toán</h2>
          <label className="mb-3 flex items-center gap-3 border border-ink p-4"><input type="radio" value="COD" checked readOnly className="accent-olive" {...register("paymentMethod")} /> Thanh toán khi nhận hàng (COD)</label>
          <div className="border border-dashed border-line p-4 text-sm text-mute">Thanh toán thẻ: {cardEnabled ? "đã bật" : "chưa được tích hợp. Chủ cửa hàng cần đăng ký cổng thanh toán và cấu hình khóa API (xem README)."}</div></section>
        <div><label className="label" htmlFor="note">Ghi chú (tùy chọn)</label><textarea id="note" rows={2} className="field" {...register("note")} /></div>
      </div>
      <aside className="h-fit space-y-5 bg-paper-2 p-8 lg:sticky lg:top-28 lg:col-span-5">
        <h2 className="text-2xl">Đơn hàng</h2>
        <ul className="divide-y divide-line text-sm">{cart.lines.map((l) => <li key={l.id} className="flex justify-between gap-4 py-3"><span>{l.name} × {l.quantity}{l.problem && <span className="err block">{l.problem}</span>}</span><span>{money(l.lineMinor)}</span></li>)}</ul>
        <dl className="space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Tạm tính</dt><dd>{money(totals.subtotalMinor)}</dd></div>
          {totals.discountMinor > 0 && <div className="flex justify-between text-olive"><dt>Giảm giá</dt><dd>−{money(totals.discountMinor)}</dd></div>}
          <div className="flex justify-between"><dt>Vận chuyển</dt><dd>{totals.shippingMinor === 0 ? "Miễn phí" : money(totals.shippingMinor)}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-lg"><dt>Tổng cộng</dt><dd>{money(totals.totalMinor)}</dd></div>
        </dl>
        {serverError && <p className="err" role="alert">{serverError}</p>}
        <button className="btn btn-solid w-full" disabled={isSubmitting}>{isSubmitting ? "Đang đặt hàng…" : "Đặt hàng"}</button>
        <p className="text-xs text-mute">Bằng việc đặt hàng, bạn xác nhận thông tin giao nhận là chính xác.</p>
      </aside>
    </form>
  );
}
