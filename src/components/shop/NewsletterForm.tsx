"use client";
import { useState } from "react";
import { useShop } from "./ShopProvider";

export function NewsletterForm() {
  const { toast } = useShop();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setErr(data.details?.email?.[0] ?? data.error ?? "Không thể đăng ký"); return; }
    setEmail(""); toast("Đã đăng ký nhận tin");
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-md items-end gap-4" noValidate>
      <div className="flex-1">
        <label htmlFor="nl-email" className="label">Email của bạn</label>
        <input id="nl-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" aria-invalid={!!err} autoComplete="email" />
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <button className="btn btn-solid" disabled={busy}>{busy ? "…" : "Đăng ký"}</button>
    </form>
  );
}
