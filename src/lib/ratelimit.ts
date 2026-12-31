// Giới hạn tần suất đơn giản trong bộ nhớ (đủ cho 1 tiến trình). Production nhiều instance nên dùng Redis.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  if (process.env.RATE_LIMIT_DISABLED === "true") return true; // chỉ dùng khi chạy test tự động
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
