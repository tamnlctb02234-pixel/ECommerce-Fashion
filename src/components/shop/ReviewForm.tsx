"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { useShop } from "./ShopProvider";

export function ReviewForm({ productId }: { productId: string }) {
  const { toast } = useShop();
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const r = await fetch(`/api/products/${productId}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating, title, body }) });
    const d = await r.json();
    if (!r.ok) { setErr(d.details?.body?.[0] ?? d.error); return; }
    toast("Cảm ơn bạn đã đánh giá"); setBody(""); setTitle(""); router.refresh();
  }
  return (
    <form onSubmit={submit} className="mt-8 max-w-xl space-y-4">
      <fieldset><legend className="label">Chấm điểm</legend>
        <div className="flex">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} sao`} aria-pressed={rating === n} onClick={() => setRating(n)}><Star size={22} className={n <= rating ? "fill-clay text-clay" : "text-line"} /></button>)}</div>
      </fieldset>
      <div><label className="label" htmlFor="rv-title">Tiêu đề (tùy chọn)</label><input id="rv-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} /></div>
      <div><label className="label" htmlFor="rv-body">Nội dung</label><textarea id="rv-body" rows={4} className="field" value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={!!err} /></div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn-solid">Gửi đánh giá</button>
    </form>
  );
}
