import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Lớp bảo vệ đầu tiên cho /admin và /api/admin. Vai trò vẫn được kiểm tra lại với DB trong từng handler.
export async function middleware(req: NextRequest) {
  const token = req.cookies.get("al_session")?.value;
  let role: string | null = null;
  try {
    if (token && process.env.AUTH_SECRET) role = (await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET))).payload.role as string;
  } catch { /* token không hợp lệ */ }
  const isApi = req.nextUrl.pathname.startsWith("/api/");
  if (role === "ADMIN") return NextResponse.next();
  if (isApi) return NextResponse.json({ error: role ? "Bạn không có quyền truy cập" : "Bạn cần đăng nhập" }, { status: role ? 403 : 401 });
  const url = req.nextUrl.clone();
  url.pathname = role ? "/" : "/login";
  url.search = role ? "" : `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
