import { AuthForm } from "@/components/account/AuthForm";
export const metadata = { title: "Đăng ký", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  return <AuthForm mode="register" next={(await searchParams).next} />;
}
