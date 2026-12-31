import { CURRENCY, currencyDigits } from "./env";

export function formatMoney(minor: number | null | undefined, currency: string = CURRENCY, locale = "vi-VN"): string {
  if (minor == null) return "—";
  const value = minor / 10 ** currencyDigits(currency);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
}
