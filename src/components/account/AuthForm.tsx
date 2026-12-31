"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, registerSchema, forgotSchema, resetSchema } from "@/lib/validation/schemas";

type Mode = "login" | "register" | "forgot" | "reset";
const schemas = { login: loginSchema, register: registerSchema, forgot: forgotSchema, reset: resetSchema };
const titles: Record<Mode, string> = { login: "Đăng nhập", register: "Tạo tài khoản", forgot: "Quên mật khẩu", reset: "Đặt lại mật khẩu" };

export function AuthForm({ mode, next = "/account", token }: { mode: Mode; next?: string; token?: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [quickLoading, setQuickLoading] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Record<string, string>>({
    resolver: zodResolver(schemas[mode] as never) as never, defaultValues: token ? { token } : {},
  });
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  async function quickLogin(email: string, password: string, label: string, redirectTo: string) {
    setErr(null); setMsg(null); setQuickLoading(label);
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const d = await r.json();
      if (!r.ok) { setErr(d.error ?? "Đăng nhập nhanh thất bại"); return; }
      router.push(redirectTo);
      router.refresh();
    } finally {
      setQuickLoading(null);
    }
  }

  async function onSubmit(values: Record<string, string>) {
    setErr(null); setMsg(null);
    const url = { login: "/api/auth/login", register: "/api/auth/register", forgot: "/api/auth/forgot-password", reset: "/api/auth/reset-password" }[mode];
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
    const d = await r.json();
    if (!r.ok) { setErr(d.details ? Object.values(d.details as Record<string, string[]>).flat()[0] : d.error); return; }
    if (mode === "forgot") { setMsg(d.message); return; }
    if (mode === "reset") { setMsg("Đã đổi mật khẩu. Bạn có thể đăng nhập."); setTimeout(() => router.push("/login"), 1200); return; }
    router.push(d.role === "ADMIN" && mode === "login" && safeNext === "/account" ? "/admin" : safeNext);
    router.refresh();
  }

  const Field = ({ n, label, type = "text", auto }: { n: string; label: string; type?: string; auto?: string }) => (
    <div><label className="label" htmlFor={n}>{label}</label><input id={n} type={type} autoComplete={auto} className="field" aria-invalid={!!errors[n]} {...register(n)} />
      {errors[n] && <p className="err" role="alert">{String(errors[n]?.message)}</p>}</div>
  );

  return (
    <div className="container-x grid min-h-[70svh] place-items-center py-16">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="w-full max-w-md space-y-7">
        <h1 className="text-5xl">{titles[mode]}</h1>
        {mode === "register" && <Field n="name" label="Họ tên" auto="name" />}
        {mode !== "reset" && <Field n="email" label="Email" type="email" auto="email" />}
        {mode !== "forgot" && <Field n="password" label={mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"} type="password" auto={mode === "login" ? "current-password" : "new-password"} />}
        {mode === "reset" && <input type="hidden" {...register("token")} />}
        {err && <p className="err" role="alert">{err}</p>}
        {msg && <p className="text-sm text-olive" role="status">{msg}</p>}
        <button className="btn btn-solid w-full" disabled={isSubmitting || !!quickLoading}>{isSubmitting ? "Vui lòng đợi…" : titles[mode]}</button>
        {mode === "login" && (
          <div className="space-y-3 border border-dashed border-line bg-paper-2/60 p-4">
            <p className="eyebrow">Đăng nhập nhanh</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={!!quickLoading || isSubmitting}
                onClick={() => quickLogin("admin@ateliermode.vn", "Admin#2026", "admin", safeNext === "/account" ? "/admin" : safeNext)}
                className="btn btn-solid !px-3 !py-2.5 text-xs"
              >
                {quickLoading === "admin" ? "Đang vào…" : "Vào nhanh Admin"}
              </button>
              <button
                type="button"
                disabled={!!quickLoading || isSubmitting}
                onClick={() => quickLogin("khach@ateliermode.vn", "Customer#2026", "customer", safeNext)}
                className="btn btn-ghost !px-3 !py-2.5 text-xs"
              >
                {quickLoading === "customer" ? "Đang vào…" : "Vào nhanh Khách"}
              </button>
            </div>
            <p className="text-[0.7rem] text-mute">
              Admin: <code>admin@ateliermode.vn</code> / <code>Admin#2026</code>
            </p>
          </div>
        )}
        <p className="space-x-4 text-sm text-ink-2">
          {mode === "login" && <><Link className="u-link" href={`/register?next=${encodeURIComponent(safeNext)}`}>Tạo tài khoản</Link><Link className="u-link" href="/forgot-password">Quên mật khẩu?</Link></>}
          {mode === "register" && <Link className="u-link" href="/login">Đã có tài khoản? Đăng nhập</Link>}
          {(mode === "forgot" || mode === "reset") && <Link className="u-link" href="/login">Quay lại đăng nhập</Link>}
        </p>
      </form>
    </div>
  );
}
