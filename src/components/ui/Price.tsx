import { formatMoney } from "@/lib/money";

export function Price({ minor, compareAt, currency, className = "" }: { minor: number | null; compareAt?: number | null; currency: string; className?: string }) {
  if (minor == null) return <span className={`text-mute text-sm ${className}`}>Chưa có giá xác thực</span>;
  return (
    <span className={`inline-flex items-baseline gap-2 ${className}`}>
      <span>{formatMoney(minor, currency)}</span>
      {compareAt ? <s className="text-mute text-[0.85em]">{formatMoney(compareAt, currency)}</s> : null}
    </span>
  );
}
