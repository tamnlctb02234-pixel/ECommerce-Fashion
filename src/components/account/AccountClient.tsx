"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShop } from "../shop/ShopProvider";

async function send(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { ok: r.ok, d: await r.json().catch(() => ({})) };
}
const errText = (d: { error?: string; details?: Record<string, string[]> }) => (d.details ? Object.values(d.details).flat()[0] : d.error) ?? "Có lỗi xảy ra";

export function LogoutButton() {
  const router = useRouter();
  return <button className="btn btn-ghost" onClick={async () => { await send("/api/auth/logout", "POST"); router.push("/"); router.refresh(); }}>Đăng xuất</button>;
}

export function ProfileForm({ name, phone, email }: { name: string; phone: string; email: string }) {
  const { toast } = useShop(); const router = useRouter();
  const [n, setN] = useState(name); const [p, setP] = useState(phone); const [err, setErr] = useState<string | null>(null);
  return (
    <form className="max-w-md space-y-6" onSubmit={async (e) => { e.preventDefault(); setErr(null); const r = await send("/api/account", "PATCH", { name: n, phone: p }); if (!r.ok) setErr(errText(r.d)); else { toast("Đã cập nhật hồ sơ"); router.refresh(); } }}>
      <div><label className="label">Email</label><p className="py-3 text-ink-2">{email}</p></div>
      <div><label className="label" htmlFor="pn">Họ tên</label><input id="pn" className="field" value={n} onChange={(e) => setN(e.target.value)} /></div>
      <div><label className="label" htmlFor="pp">Số điện thoại</label><input id="pp" className="field" value={p} onChange={(e) => setP(e.target.value)} /></div>
      {err && <p className="err" role="alert">{err}</p>}<button className="btn btn-solid">Lưu</button>
    </form>
  );
}

export function PasswordForm() {
  const { toast } = useShop();
  const [cur, setCur] = useState(""); const [nw, setNw] = useState(""); const [err, setErr] = useState<string | null>(null);
  return (
    <form className="max-w-md space-y-6" onSubmit={async (e) => { e.preventDefault(); setErr(null); const r = await send("/api/account/password", "POST", { currentPassword: cur, newPassword: nw }); if (!r.ok) setErr(errText(r.d)); else { toast("Đã đổi mật khẩu"); setCur(""); setNw(""); } }}>
      <div><label className="label" htmlFor="cp1">Mật khẩu hiện tại</label><input id="cp1" type="password" autoComplete="current-password" className="field" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
      <div><label className="label" htmlFor="cp2">Mật khẩu mới</label><input id="cp2" type="password" autoComplete="new-password" className="field" value={nw} onChange={(e) => setNw(e.target.value)} /></div>
      {err && <p className="err" role="alert">{err}</p>}<button className="btn btn-solid">Đổi mật khẩu</button>
    </form>
  );
}

type Addr = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; postcode: string | null; isDefault: boolean };
export function AddressManager({ addresses }: { addresses: Addr[] }) {
  const router = useRouter(); const { toast } = useShop();
  const [f, setF] = useState({ fullName: "", phone: "", line1: "", city: "", postcode: "" }); const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <ul className="space-y-4">
        {addresses.length === 0 && <li className="text-sm text-mute">Chưa có địa chỉ nào.</li>}
        {addresses.map((a) => (
          <li key={a.id} className="border border-line p-5 text-sm"><p>{a.fullName} · {a.phone}</p><p className="text-ink-2">{[a.line1, a.line2, a.city, a.postcode].filter(Boolean).join(", ")}</p>
            {a.isDefault && <p className="eyebrow mt-2">Mặc định</p>}
            <button className="u-link mt-3 text-xs text-clay" onClick={async () => { await send(`/api/account/addresses/${a.id}`, "DELETE"); router.refresh(); }}>Xóa</button></li>
        ))}
      </ul>
      <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); setErr(null); const r = await send("/api/account/addresses", "POST", { ...f, country: "VN" }); if (!r.ok) setErr(errText(r.d)); else { toast("Đã lưu địa chỉ"); setF({ fullName: "", phone: "", line1: "", city: "", postcode: "" }); router.refresh(); } }}>
        <h2 className="text-2xl">Thêm địa chỉ</h2>
        {([["fullName", "Họ tên"], ["phone", "Số điện thoại"], ["line1", "Địa chỉ"], ["city", "Tỉnh / Thành phố"], ["postcode", "Mã bưu chính"]] as const).map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={`a-${k}`}>{l}</label><input id={`a-${k}`} className="field" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
        {err && <p className="err" role="alert">{err}</p>}<button className="btn btn-solid">Lưu địa chỉ</button>
      </form>
    </div>
  );
}
