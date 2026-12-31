"use client";
import { useCallback, useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/money";
import { currencyDigits } from "@/lib/env";

type Stats = {
  revenueMinor: number;
  orders: number;
  customers: number;
  pending: number;
  lowStock: number;
  products: Record<string, number>;
  chart: { day: string; revenueMinor: number; orders: number }[];
  topProducts: { name: string; sold: number }[];
};

function formatAxis(v: number, currency: string) {
  if (currency === "VND") {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}tr`;
    if (v >= 1_000) return `${Math.round(v / 1_000)}k`;
  }
  return String(v);
}

export function Dashboard({ currency }: { currency: string }) {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/stats")
      .then(async (r) => (r.ok ? setS(await r.json()) : setErr((await r.json()).error)))
      .catch(() => setErr("Không tải được số liệu"));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener("admin:data-changed", load);
    return () => window.removeEventListener("admin:data-changed", load);
  }, [load]);

  if (err) return <p className="err">{err}</p>;
  if (!s) return <p className="text-mute">Đang tải số liệu…</p>;
  const empty = s.orders === 0;
  const divisor = 10 ** currencyDigits(currency);
  const tiles = [
    ["Doanh thu", formatMoney(s.revenueMinor, currency)],
    ["Đơn hàng", s.orders],
    ["Chờ xác nhận", s.pending],
    ["Khách hàng", s.customers],
    ["Sản phẩm xác minh", s.products.VERIFIED ?? 0],
    ["Chưa có giá", s.products.UNAVAILABLE ?? 0],
    ["Tồn kho thấp (≤5)", s.lowStock],
  ] as const;
  const data = s.chart.map((c) => ({ ...c, revenue: c.revenueMinor / divisor, label: c.day.slice(5) }));

  return (
    <div className="space-y-10">
      <h1 className="text-4xl">Tổng quan</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-white-soft p-5 shadow-[0_6px_20px_-14px_rgba(23,20,15,0.16)]">
            <p className="eyebrow">{k}</p>
            <p className="mt-2 font-display text-3xl">{v}</p>
          </div>
        ))}
      </div>
      {empty && (
        <p className="border border-dashed border-line p-6 text-sm text-mute">
          Chưa có đơn hàng thật nào nên biểu đồ để trống. Số liệu chỉ tính từ đơn hàng trong cơ sở dữ liệu.
        </p>
      )}
      <section aria-label="Doanh thu 30 ngày">
        <h2 className="mb-4 text-2xl">Doanh thu 30 ngày</h2>
        <div className="h-72 border border-line bg-white-soft p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid stroke="#d9d0bd" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
              <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={(v) => formatAxis(Number(v), currency)} />
              <Tooltip formatter={(v) => [formatMoney(Math.round(Number(v) * divisor), currency), "Doanh thu"]} />
              <Area dataKey="revenue" stroke="#36452b" fill="#36452b" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section aria-label="Số đơn theo ngày">
        <h2 className="mb-4 text-2xl">Số đơn theo ngày</h2>
        <div className="h-60 border border-line bg-white-soft p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid stroke="#d9d0bd" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
              <Tooltip />
              <Bar dataKey="orders" fill="#a8481f" name="Đơn" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      {s.topProducts.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl">Bán chạy</h2>
          <ul className="divide-y divide-line border border-line bg-white-soft text-sm">
            {s.topProducts.map((t) => (
              <li key={t.name} className="flex justify-between p-4">
                <span>{t.name}</span>
                <b>{t.sold}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
