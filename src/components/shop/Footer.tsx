import Link from "next/link";
import { NewsletterForm } from "./NewsletterForm";

export function Footer({ siteName, categories }: { siteName: string; categories: { name: string; slug: string }[] }) {
  return (
    <footer className="mt-24 border-t border-line bg-paper-2">
      <div className="container-x grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="font-display text-3xl">{siteName}</p>
          <p className="mt-3 max-w-sm text-sm text-ink-2">
            Thời trang tối giản cho nhịp sống hiện đại. Đăng ký email để nhận thông báo bộ sưu tập mới và ưu đãi dành riêng cho thành viên.
          </p>
          <div className="mt-6"><NewsletterForm /></div>
        </div>
        <nav aria-label="Danh mục" className="md:col-span-2 md:col-start-7">
          <p className="eyebrow mb-4">Danh mục</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="u-link" href="/shop">Tất cả sản phẩm</Link></li>
            {categories.slice(0, 6).map((c) => <li key={c.slug}><Link className="u-link" href={`/shop?category=${c.slug}`}>{c.name}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Tài khoản" className="md:col-span-2">
          <p className="eyebrow mb-4">Tài khoản</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="u-link" href="/account">Hồ sơ</Link></li>
            <li><Link className="u-link" href="/account/orders">Đơn hàng</Link></li>
            <li><Link className="u-link" href="/account/wishlist">Yêu thích</Link></li>
            <li><Link className="u-link" href="/admin">Quản trị (Admin)</Link></li>
          </ul>
        </nav>
        <div className="md:col-span-2">
          <p className="eyebrow mb-4">Hỗ trợ</p>
          <ul className="space-y-2.5 text-xs leading-relaxed text-ink-2">
            <li>Hotline: 0901 234 567</li>
            <li>Email: hello@ateliermode.vn</li>
            <li>Đổi trả trong 7 ngày</li>
            <li>Miễn phí ship từ 500.000₫</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-mute">© {new Date().getFullYear()} {siteName}. Thời trang tối giản.</div>
    </footer>
  );
}
