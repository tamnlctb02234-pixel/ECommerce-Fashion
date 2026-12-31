import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { baseWhere } from "@/lib/services/catalog";
import { SITE_NAME } from "@/lib/env";
import { ShopProvider } from "@/components/shop/ShopProvider";
import { MotionProvider } from "@/components/motion/Providers";
import { ScrollProgress } from "@/components/motion/Reveal";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { QuickView } from "@/components/shop/QuickView";
import { CustomerAssistant } from "@/components/shop/CustomerAssistant";

export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const where = baseWhere();
  const [user, cats, banner] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, slug: true, _count: { select: { products: { where } } } },
    }),
    prisma.banner.findFirst({ where: { placement: "announcement", isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const categories = cats.filter((c) => c._count.products > 0).map((c) => ({ name: c.name, slug: c.slug, count: c._count.products }));

  return (
    <MotionProvider>
      <ShopProvider user={user ? { id: user.id, name: user.name, role: user.role } : null}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">Bỏ qua đến nội dung chính</a>
        <ScrollProgress />
        <Header categories={categories} siteName={SITE_NAME} announcement={banner?.title ?? null} />
        <main id="main">{children}</main>
        <Footer siteName={SITE_NAME} categories={categories} />
        <CartDrawer />
        <QuickView />
        <CustomerAssistant />
      </ShopProvider>
    </MotionProvider>
  );
}
