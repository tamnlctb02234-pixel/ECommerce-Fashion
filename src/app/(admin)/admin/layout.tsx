import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SITE_NAME } from "@/lib/env";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminAiChat } from "@/components/admin/AdminAiChat";

export const metadata = { title: "Quản trị", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/");
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr] xl:flex">
      <AdminNav siteName={SITE_NAME} />
      <main className="min-w-0 flex-1 p-6 md:p-9">{children}</main>
      <AdminAiChat />
    </div>
  );
}
