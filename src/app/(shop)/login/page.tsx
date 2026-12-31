import { AuthForm } from "@/components/account/AuthForm";
export const metadata = { title: "Đăng nhập", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  return <AuthForm mode="login" next={(await searchParams).next} />;
}
