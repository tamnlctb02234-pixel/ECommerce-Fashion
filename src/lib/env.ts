// Cấu hình tập trung. Chỉ đọc biến môi trường ở đây.
const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || "VND";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Atelier Mode";
export const SHOW_DEMO = process.env.SHOW_DEMO_DATA === "true";

export function currencyDigits(currency: string = CURRENCY): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function toMinor(amount: number, currency: string = CURRENCY): number {
  return Math.round(amount * 10 ** currencyDigits(currency));
}

export const SHIPPING = {
  standardFeeMinor: toMinor(num(process.env.SHIPPING_STANDARD_FEE, 30000)),
  expressFeeMinor: toMinor(num(process.env.SHIPPING_EXPRESS_FEE, 50000)),
  freeOverMinor: toMinor(num(process.env.FREE_SHIPPING_OVER, 500000)),
};

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET chưa được cấu hình hoặc ngắn hơn 32 ký tự. Xem file .env.example.");
  }
  return s;
}

export const SMTP_CONFIGURED = Boolean(process.env.SMTP_HOST);
export const CARD_PAYMENTS_ENABLED = false; // Chưa tích hợp cổng thanh toán. Xem README mục "Thanh toán".
