"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Shirt,
  FileText,
  FolderOpen,
  Tag,
  ShoppingBag,
  Users,
  Ticket,
  Boxes,
  MessageSquare,
  Image as ImageIcon,
  ArrowLeft,
} from "lucide-react";

const GROUPS = [
  {
    label: "Tổng quan",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Catalog",
    items: [
      { href: "/admin/products", label: "Sản phẩm", icon: Shirt },
      { href: "/admin/product-details", label: "Chi tiết SP", icon: FileText },
      { href: "/admin/categories", label: "Danh mục", icon: FolderOpen },
      { href: "/admin/brands", label: "Thương hiệu", icon: Tag },
      { href: "/admin/inventory", label: "Tồn kho", icon: Boxes },
    ],
  },
  {
    label: "Bán hàng",
    items: [
      { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingBag },
      { href: "/admin/customers", label: "Khách hàng", icon: Users },
      { href: "/admin/coupons", label: "Mã giảm giá", icon: Ticket },
    ],
  },
  {
    label: "Nội dung",
    items: [
      { href: "/admin/reviews", label: "Đánh giá", icon: MessageSquare },
      { href: "/admin/banners", label: "Banner", icon: ImageIcon },
    ],
  },
];

export function AdminNav({ siteName }: { siteName: string }) {
  const pathname = usePathname();
  return (
    <aside className="flex flex-col border-b border-line bg-ink px-5 py-7 text-paper md:min-h-screen md:border-b-0 xl:w-[240px] xl:shrink-0">
      <div className="mb-8 px-2">
        <p className="font-display text-2xl tracking-tight">{siteName}</p>
        <p className="mt-1 text-[0.65rem] uppercase tracking-[0.22em] text-paper/50">Quản trị · AI</p>
      </div>

      <nav aria-label="Quản trị" className="flex-1 space-y-6">
        {GROUPS.map((g) => (
          <div key={g.label}>
            <p className="mb-2.5 px-2.5 text-[0.62rem] uppercase tracking-[0.2em] text-paper/40">{g.label}</p>
            <ul className="space-y-1.5">
              {g.items.map(({ href, label, icon: Icon }) => {
                const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.86rem] transition-colors ${
                        active
                          ? "bg-paper text-ink font-medium"
                          : "text-paper/80 hover:bg-paper/10 hover:text-paper"
                      }`}
                    >
                      <Icon size={16} strokeWidth={active ? 2 : 1.7} />
                      <span>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-8 border-t border-paper/15 pt-5">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-paper/65 transition-colors hover:bg-paper/10 hover:text-paper"
        >
          <ArrowLeft size={15} />
          <span>Về cửa hàng</span>
        </Link>
      </div>
    </aside>
  );
}
