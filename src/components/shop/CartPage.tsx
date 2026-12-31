"use client";
import Link from "next/link";
import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useShop } from "./ShopProvider";
import { Img } from "../ui/Img";
import { formatMoney } from "@/lib/money";

export function CartPage() {
  const { cart, updateLine, applyCoupon, removeCoupon } = useShop();
  const [code, setCode] = useState("");
  if (!cart) return <p className="container-x py-24 text-mute">Đang tải giỏ hàng…</p>;
  if (cart.lines.length === 0) {
    return (
      <div className="container-x py-28 text-center">
        <h1 className="text-4xl">Giỏ hàng đang trống</h1>
        <Link href="/shop" className="btn btn-solid mt-8">Tiếp tục mua sắm</Link>
      </div>
    );
  }
  const blocked = cart.lines.some((l) => l.problem && !l.problem.startsWith("Chỉ còn")) || cart.lines.some((l) => l.quantity > l.stock);
  return (
    <div className="container-x py-14">
      <h1 className="mb-12 text-5xl">Giỏ hàng</h1>
      <div className="grid gap-14 lg:grid-cols-12">
        <ul className="divide-y divide-line border-y border-line lg:col-span-8">
          {cart.lines.map((l) => (
            <li key={l.id} className="flex gap-5 py-6">
              <Link href={`/product/${l.slug}`} className="card-img !aspect-square w-28 shrink-0"><Img src={l.image} alt={l.name} /></Link>
              <div className="flex flex-1 flex-col">
                <Link href={`/product/${l.slug}`} className="text-lg leading-snug">{l.name}</Link>
                <p className="text-sm text-mute">{l.variantLabel} · {formatMoney(l.unitMinor, cart.currency)}</p>
                {l.problem && <p className="err">{l.problem}</p>}
                <div className="mt-auto flex items-center justify-between pt-4">
                  <div className="flex items-center border border-line">
                    <button aria-label="Giảm" className="grid h-10 w-10 place-items-center" onClick={() => updateLine(l.id, l.quantity - 1)}><Minus size={14} /></button>
                    <span className="w-10 text-center">{l.quantity}</span>
                    <button aria-label="Tăng" className="grid h-10 w-10 place-items-center" onClick={() => updateLine(l.id, l.quantity + 1)}><Plus size={14} /></button>
                  </div>
                  <span>{formatMoney(l.lineMinor, cart.currency)}</span>
                </div>
              </div>
              <button aria-label={`Xóa ${l.name}`} className="self-start text-mute hover:text-clay" onClick={() => updateLine(l.id, 0)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
        <aside className="h-fit space-y-5 bg-paper-2 p-8 lg:col-span-4">
          <h2 className="text-2xl">Tóm tắt</h2>
          {cart.coupon ? (
            <p className="flex items-center justify-between text-sm">Mã <b>{cart.coupon.code}</b><button className="u-link text-xs" onClick={removeCoupon}>Bỏ mã</button></p>
          ) : (
            <form className="flex items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (code.trim() && (await applyCoupon(code.trim()))) setCode(""); }}>
              <div className="flex-1"><label className="label" htmlFor="cp">Mã giảm giá</label><input id="cp" className="field" value={code} onChange={(e) => setCode(e.target.value)} /></div>
              <button className="btn btn-ghost !px-4 !py-3">Áp dụng</button>
            </form>
          )}
          {cart.couponMessage && <p className="err">{cart.couponMessage}</p>}
          <dl className="space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between"><dt>Tạm tính</dt><dd>{formatMoney(cart.subtotalMinor, cart.currency)}</dd></div>
            {cart.discountMinor > 0 && <div className="flex justify-between text-olive"><dt>Giảm giá</dt><dd>−{formatMoney(cart.discountMinor, cart.currency)}</dd></div>}
            <div className="flex justify-between text-mute"><dt>Vận chuyển</dt><dd>Tính ở bước thanh toán</dd></div>
          </dl>
          <Link href="/checkout" aria-disabled={blocked} className={`btn btn-solid w-full ${blocked ? "pointer-events-none opacity-45" : ""}`}>Thanh toán</Link>
          {blocked && <p className="err">Vui lòng xử lý các sản phẩm có cảnh báo trước khi thanh toán.</p>}
        </aside>
      </div>
    </div>
  );
}
