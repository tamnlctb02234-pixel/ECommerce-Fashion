import { AuthForm } from "@/components/account/AuthForm";
export const metadata = { title: "Quên mật khẩu", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  return <AuthForm mode="forgot" />;
}
