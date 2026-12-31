import { AuthForm } from "@/components/account/AuthForm";
export const metadata = { title: "Đặt lại mật khẩu", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  return <AuthForm mode="reset" token={(await searchParams).token} />;
}
