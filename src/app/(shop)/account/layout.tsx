import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LogoutButton } from "@/components/account/AccountClient";

export const metadata = { robots: { index: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const links = [["/account", "Hồ sơ"], ["/account/orders", "Đơn hàng"], ["/account/wishlist", "Yêu thích"], ["/account/addresses", "Địa chỉ"], ["/account/security", "Mật khẩu"]];
  return (
    <div className="container-x py-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4"><h1 className="text-5xl">Xin chào, {user.name}</h1><div className="flex gap-3">{user.role === "ADMIN" && <Link href="/admin" className="btn btn-ghost">Quản trị</Link>}<LogoutButton /></div></div>
      <nav aria-label="Tài khoản" className="mb-12 flex flex-wrap gap-8 border-b border-line pb-4 text-sm">{links.map(([h, l]) => <Link key={h} href={h} className="u-link">{l}</Link>)}</nav>
      {children}
    </div>
  );
}
