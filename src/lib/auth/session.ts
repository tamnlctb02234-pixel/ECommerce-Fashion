import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { authSecret } from "../env";
import { prisma } from "../db";
import { ApiError } from "../http";

export const SESSION_COOKIE = "al_session";
const MAX_AGE = 60 * 60 * 24 * 14;

export type Session = { userId: string; role: "CUSTOMER" | "ADMIN" };

const key = () => new TextEncoder().encode(authSecret());

export async function signSession(s: Session): Promise<string> {
  return new SignJWT({ role: s.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
}

export async function readSessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (!payload.sub) return null;
    return { userId: payload.sub, role: payload.role === "ADMIN" ? "ADMIN" : "CUSTOMER" };
  } catch {
    return null;
  }
}

export async function setSessionCookie(s: Session) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession(s), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSession(): Promise<Session | null> {
  return readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

// Lấy user hiện tại từ DB (vai trò luôn được kiểm tra lại, không tin hoàn toàn vào token).
export async function getCurrentUser() {
  const s = await getSession();
  if (!s) return null;
  const user = await prisma.user.findUnique({
    where: { id: s.userId },
    select: { id: true, email: true, name: true, phone: true, role: true },
  });
  return user;
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, "Bạn cần đăng nhập");
  return u;
}

export async function requireAdmin() {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, "Bạn cần đăng nhập");
  if (u.role !== "ADMIN") throw new ApiError(403, "Bạn không có quyền truy cập");
  return u;
}
