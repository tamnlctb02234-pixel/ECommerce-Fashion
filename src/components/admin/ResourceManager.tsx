"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2, Plus, X } from "lucide-react";

export type Field = { key: string; label: string; type?: "text" | "number" | "textarea" | "checkbox" | "select" | "datetime-local" | "url"; options?: { value: string; label: string }[]; required?: boolean; hint?: string };
export type Column = { key: string; label: string; render?: (row: Row) => React.ReactNode };
type Row = Record<string, unknown> & { id: string };

type Props = {
  resource: string; title: string; columns: Column[]; fields?: Field[]; canCreate?: boolean; canDelete?: boolean; canEdit?: boolean;
  defaults?: Record<string, unknown>; filters?: { value: string; label: string }[]; extraActions?: (row: Row, reload: () => void) => React.ReactNode;
};

export function ResourceManager({ resource, title, columns, fields = [], canCreate = true, canDelete = true, canEdit = true, defaults = {}, filters, extraActions }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [edit, setEdit] = useState<{ id?: string; values: Record<string, unknown> } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(q ? { q } : {}), ...(filter ? { filter } : {}) });
    const r = await fetch(`/api/admin/${resource}?${p}`);
    const d = await r.json();
    setLoading(false);
    if (!r.ok) { setMsg({ t: d.error ?? "Không tải được dữ liệu", ok: false }); return; }
    setRows(d.rows); setTotal(d.total);
  }, [resource, page, q, filter]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => {
    const onChanged = () => load();
    window.addEventListener("admin:data-changed", onChanged);
    return () => window.removeEventListener("admin:data-changed", onChanged);
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!edit) return; setErr(null);
    const r = await fetch(`/api/admin/${resource}${edit.id ? `/${edit.id}` : ""}`, { method: edit.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit.values) });
    const d = await r.json();
    if (!r.ok) { setErr(d.details ? Object.entries(d.details as Record<string, string[]>).map(([k, v]) => `${k}: ${v[0]}`).join("; ") : d.error); return; }
    setEdit(null); setMsg({ t: "Đã lưu", ok: true }); load();
  }
  async function del(row: Row) {
    if (!confirm("Xóa mục này? Hành động không thể hoàn tác.")) return;
    const r = await fetch(`/api/admin/${resource}/${row.id}`, { method: "DELETE" });
    const d = await r.json();
    setMsg({ t: r.ok ? "Đã xóa" : d.error, ok: r.ok }); load();
  }

  const set = (k: string, v: unknown) => setEdit((s) => (s ? { ...s, values: { ...s.values, [k]: v } } : s));
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">{title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <input aria-label="Tìm kiếm" placeholder="Tìm kiếm…" className="field !w-56" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          {filters && <select aria-label="Lọc" className="field !w-40" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}><option value="">Tất cả</option>{filters.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select>}
          {canCreate && fields.length > 0 && <button className="btn btn-solid !py-3" onClick={() => { setErr(null); setEdit({ values: { ...defaults } }); }}><Plus size={14} /> Thêm</button>}
        </div>
      </div>
      {msg && <p role="status" className={`mb-4 text-sm ${msg.ok ? "text-olive" : "err"}`}>{msg.t}</p>}
      <div className="overflow-x-auto rounded-xl border border-line bg-white-soft shadow-[0_6px_24px_-16px_rgba(23,20,15,0.18)]">
        <table className="admin-table w-full">
          <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={columns.length + 1} className="text-mute">Đang tải…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={columns.length + 1} className="text-mute">Không có dữ liệu.</td></tr>}
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => <td key={c.key}>{c.render ? c.render(row) : String(row[c.key] ?? "—")}</td>)}
                <td className="whitespace-nowrap text-right">
                  {extraActions?.(row, load)}
                  {canEdit && fields.length > 0 && <button aria-label="Sửa" className="p-2" onClick={() => { setErr(null); setEdit({ id: row.id, values: { ...row } }); }}><Pencil size={15} /></button>}
                  {canDelete && <button aria-label="Xóa" className="p-2 text-clay" onClick={() => del(row)}><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex items-center justify-between text-sm text-mute">
        <span>{total} mục</span>
        <div className="flex items-center gap-3"><button className="btn btn-ghost !px-3 !py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button><span>{page}/{pages}</span><button className="btn btn-ghost !px-3 !py-1.5" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau</button></div>
      </div>

      {edit && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={edit.id ? "Sửa" : "Thêm"}>
          <button aria-label="Đóng" className="absolute inset-0 bg-ink/50" onClick={() => setEdit(null)} />
          <form onSubmit={save} className="relative max-h-[90svh] w-full max-w-xl space-y-5 overflow-y-auto bg-paper p-8">
            <div className="flex items-center justify-between"><h2 className="text-2xl">{edit.id ? "Sửa" : "Thêm"} — {title}</h2><button type="button" aria-label="Đóng" onClick={() => setEdit(null)}><X size={18} /></button></div>
            {fields.map((f) => {
              const v = edit.values[f.key];
              const id = `f-${f.key}`;
              return (
                <div key={f.key}>
                  {f.type === "checkbox" ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-olive" checked={Boolean(v)} onChange={(e) => set(f.key, e.target.checked)} />{f.label}</label> : (
                    <>
                      <label className="label" htmlFor={id}>{f.label}</label>
                      {f.type === "textarea" ? <textarea id={id} rows={3} className="field" value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)} />
                        : f.type === "select" ? <select id={id} className="field" value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)}><option value="">—</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                        : <input id={id} type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} required={f.required} className="field" value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)} />}
                      {f.hint && <p className="mt-1 text-xs text-mute">{f.hint}</p>}
                    </>
                  )}
                </div>
              );
            })}
            {err && <p className="err" role="alert">{err}</p>}
            <div className="flex gap-3"><button className="btn btn-solid">Lưu</button><button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Hủy</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
