"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, X, Send, Sparkles, ShoppingBag } from "lucide-react";
import { useShop } from "./ShopProvider";
import { Price } from "../ui/Price";
import { Img } from "../ui/Img";

type Rec = {
  id: string;
  slug: string;
  name: string;
  priceMinor: number | null;
  currency: string;
  image: string | null;
  variantId: string | null;
  stock: number;
  category: string | null;
};

type Msg = { id: string; role: "user" | "assistant"; text: string; products?: Rec[] };

const SUGGESTIONS = [
  "Gợi ý đồ dưới 500k",
  "Mã giảm giá đang có",
  "Phí vận chuyển & đổi trả",
  "Tư vấn túi xách đi làm",
];

function renderText(text: string) {
  return text.split("\n").map((line, i) => (
    <p key={i} className={i > 0 ? "mt-1" : ""}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((seg, j) =>
        seg.startsWith("**") && seg.endsWith("**") ? (
          <strong key={j} className="font-semibold text-ink">{seg.slice(2, -2)}</strong>
        ) : (
          <span key={j}>{seg}</span>
        ),
      )}
    </p>
  ));
}

export function CustomerAssistant() {
  const { addToCart } = useShop();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: "hi",
      role: "assistant",
      text: "Xin chào! Mình là **Trợ lý mua sắm Atelier Mode**.\nCần tìm đồ theo ngân sách, tư vấn phối đồ hay xem mã giảm giá? Nhắn mình nhé!",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading, open]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    setInput("");
    setMsgs((m) => [...m, { id: `u-${Date.now()}`, role: "user", text: q }]);
    setLoading(true);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const d = await r.json();
      setMsgs((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", text: r.ok ? d.reply : "Xin lỗi, hiện chưa thể phản hồi.", products: d.products },
      ]);
    } catch {
      setMsgs((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", text: "Không thể kết nối trợ lý. Vui lòng thử lại." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[90]">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="mb-3 flex h-[480px] w-[min(360px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-white-soft shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-ink px-4 py-3.5 text-paper">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-paper/15">
                  <Sparkles size={15} />
                </span>
                <div>
                  <p className="text-sm font-medium leading-none">Trợ lý mua sắm</p>
                  <p className="mt-1 text-[0.68rem] text-paper/65">Tư vấn nhanh · Atelier Mode</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Đóng trợ lý" className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper/15">
                <X size={16} />
              </button>
            </div>

            {/* Quick suggestions */}
            <div className="flex flex-wrap gap-1.5 border-b border-line bg-paper/60 px-3 py-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-line bg-white-soft px-2.5 py-1 text-[0.68rem] text-ink-2 transition-colors hover:border-ink hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5 text-[0.8rem] leading-relaxed">
              {msgs.map((m) => (
                <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={
                      m.role === "user"
                        ? "max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3.5 py-2 text-paper"
                        : "max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-paper/70 px-3.5 py-2.5 text-ink-2"
                    }
                  >
                    {m.role === "user" ? <p>{m.text}</p> : renderText(m.text)}
                    {m.products && m.products.length > 0 && (
                      <div className="mt-2.5 space-y-2">
                        {m.products.map((p) => (
                          <div key={p.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-white-soft p-2">
                            <Link href={`/product/${p.slug}`} className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-paper-2">
                              <Img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link href={`/product/${p.slug}`} className="block truncate text-[0.74rem] font-medium text-ink hover:underline">{p.name}</Link>
                              <Price minor={p.priceMinor} currency={p.currency} className="text-[0.72rem] text-olive" />
                            </div>
                            {p.variantId && p.stock > 0 && (
                              <button
                                onClick={() => addToCart(p.variantId!, 1)}
                                title="Thêm vào giỏ"
                                aria-label={`Thêm ${p.name} vào giỏ`}
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink text-paper hover:bg-olive"
                              >
                                <ShoppingBag size={13} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && <p className="text-xs text-mute">Đang tìm gợi ý phù hợp…</p>}
              <div ref={endRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="border-t border-line bg-paper/40 p-2.5"
            >
              <div className="flex items-center gap-2 rounded-xl border border-line bg-white-soft px-3 py-1.5 focus-within:border-ink">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Hỏi sản phẩm, size, mã giảm giá…"
                  className="w-full bg-transparent text-xs outline-none placeholder:text-mute"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Gửi tin nhắn"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink text-paper disabled:opacity-40"
                >
                  <Send size={12} />
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Đóng trợ lý mua sắm" : "Mở trợ lý mua sắm"}
        className="ml-auto flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-xs font-medium text-paper shadow-xl transition-transform hover:scale-105 hover:bg-olive"
      >
        {open ? <X size={16} /> : <MessageCircle size={16} />}
        <span>{open ? "Đóng" : "Hỗ trợ mua sắm"}</span>
      </button>
    </div>
  );
}
