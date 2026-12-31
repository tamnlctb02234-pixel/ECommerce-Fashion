"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Database, ArrowUpRight, PanelRightClose, Trash2, Settings, Check, X } from "lucide-react";

type ResultItem = { label: string; value: string; hint?: string };
type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  mutated?: boolean;
  href?: string;
  items?: ResultItem[];
  error?: boolean;
  warning?: string;
};

type AiConfig = {
  configured: boolean;
  source: "db" | "env" | "none";
  maskedKey: string | null;
  model: string;
  models?: { id: string; label: string }[];
};

const DEFAULT_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Nhanh & mới nhất)" },
  { id: "gemini-3.8-flash", label: "gemini-3.8-flash (Mạnh & thông minh)" },
  { id: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
];

const QUICK_PROMPTS = [
  "Thống kê doanh thu",
  "Sản phẩm có giá bằng 290 nghìn",
  "Sản phẩm sắp hết hàng",
  "Đơn hàng chờ xác nhận",
  "Danh sách mã giảm giá",
  "Giúp",
];

function renderMarkdownLite(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, j) => {
      if (seg.startsWith("**") && seg.endsWith("**")) return <strong key={j} className="font-semibold text-ink">{seg.slice(2, -2)}</strong>;
      if (seg.startsWith("`") && seg.endsWith("`")) return <code key={j} className="rounded bg-paper-2 px-1 py-0.5 text-[0.72rem] text-ink">{seg.slice(1, -1)}</code>;
      return <span key={j}>{seg}</span>;
    });
    return <p key={i} className={i > 0 ? "mt-1.5" : ""}>{parts}</p>;
  });
}

const WELCOME: Msg = {
  id: "welcome",
  role: "assistant",
  text: "Xin chào Admin! Tôi là **AI Admin Copilot** kết nối trực tiếp với database.\nBấm **⚙️** góc trên phải để dán **Gemini API Key** và trò chuyện tự nhiên, hoặc dùng ngay các câu hỏi nhanh bên trên.",
};

export function AdminAiChat() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfg, setCfg] = useState<AiConfig>({
    configured: false,
    source: "none",
    maskedKey: null,
    model: "gemini-3.5-flash-lite",
    models: DEFAULT_MODELS,
  });
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("gemini-3.5-flash-lite");
  const [cfgMsg, setCfgMsg] = useState<string | null>(null);
  const [savingCfg, setSavingCfg] = useState(false);

  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/admin/ai/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AiConfig | null) => {
        if (d) {
          setCfg(d);
          setModelInput(d.model);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading, open]);

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingCfg(true);
    setCfgMsg(null);
    const r = await fetch("/api/admin/ai/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: apiKeyInput.trim() || undefined, model: modelInput }),
    });
    const d = await r.json();
    setSavingCfg(false);
    if (r.ok) {
      setCfg(d);
      setApiKeyInput("");
      setCfgMsg("Đã lưu cấu hình AI.");
      setTimeout(() => { setSettingsOpen(false); setCfgMsg(null); }, 800);
    } else {
      setCfgMsg(d.error ?? "Không lưu được cấu hình.");
    }
  }

  async function clearKey() {
    const r = await fetch("/api/admin/ai/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearKey: true }),
    });
    if (r.ok) {
      setCfg(await r.json());
      setCfgMsg("Đã gỡ API key.");
    }
  }

  async function send(text: string) {
    const prompt = text.trim();
    if (!prompt || loading) return;
    setInput("");
    const history = msgs.filter((m) => m.id !== "welcome" && !m.error).slice(-10).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { id: `u-${Date.now()}`, role: "user", text: prompt }]);
    setLoading(true);
    try {
      const r = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, history }),
      });
      const d = await r.json();
      if (!r.ok) {
        setMsgs((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", text: d.error ?? "Có lỗi xảy ra.", error: true }]);
      } else {
        setMsgs((m) => [
          ...m,
          { id: `a-${Date.now()}`, role: "assistant", text: d.reply, mutated: d.mutated, href: d.href, items: d.items, warning: d.warning },
        ]);
        if (d.mutated) {
          window.dispatchEvent(new CustomEvent("admin:data-changed"));
          router.refresh();
        }
      }
    } catch {
      setMsgs((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", text: "Không thể kết nối máy chủ.", error: true }]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label="Mở hộp chat AI Admin"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-xs uppercase tracking-widest text-paper shadow-xl transition-transform hover:scale-105"
      >
        <Sparkles size={15} /> AI Copilot
      </button>
    );
  }

  return (
    <aside
      aria-label="Trợ lý AI Quản trị"
      className="flex h-[580px] w-full flex-col border-t border-line bg-white-soft xl:sticky xl:top-0 xl:h-screen xl:w-[385px] xl:shrink-0 xl:border-l xl:border-t-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-paper">
            <Sparkles size={15} />
          </span>
          <div>
            <p className="text-sm font-medium leading-none">AI Admin Copilot</p>
            <p className={`mt-1 flex items-center gap-1 text-[0.68rem] ${cfg.configured ? "text-olive" : "text-mute"}`}>
              <Database size={11} />
              {cfg.configured ? `Gemini AI (${cfg.model})` : "Smart DB · Chưa gắn API Key"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => setSettingsOpen((v) => !v)} aria-label="Cấu hình API Key" title="Cấu hình Gemini API Key" className={`grid h-8 w-8 place-items-center rounded ${settingsOpen ? "bg-ink text-paper" : "text-mute hover:text-ink"}`}>
            <Settings size={15} />
          </button>
          <button type="button" onClick={() => setMsgs([WELCOME])} aria-label="Xóa lịch sử chat" title="Xóa lịch sử chat" className="grid h-8 w-8 place-items-center text-mute hover:text-ink">
            <Trash2 size={14} />
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Thu gọn AI Copilot" title="Thu gọn" className="grid h-8 w-8 place-items-center text-mute hover:text-ink">
            <PanelRightClose size={16} />
          </button>
        </div>
      </div>

      {/* API Key Settings Panel */}
      {settingsOpen && (
        <form onSubmit={saveConfig} className="space-y-3 border-b border-line bg-paper-2 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-medium text-ink">Cấu hình Gemini API Key</p>
            <button type="button" onClick={() => setSettingsOpen(false)} aria-label="Đóng cài đặt"><X size={14} /></button>
          </div>
          {cfg.configured && (
            <p className="flex items-center gap-1 text-[0.7rem] text-olive">
              <Check size={12} /> Đang dùng key: <code>{cfg.maskedKey}</code> ({cfg.source === "db" ? "lưu trong DB" : "từ .env"})
            </p>
          )}
          <div>
            <label className="mb-1 block text-[0.68rem] uppercase tracking-wider text-mute">API Key mới</label>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIza..."
              className="w-full border border-line bg-white-soft px-2.5 py-2 text-xs outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[0.68rem] uppercase tracking-wider text-mute">Model</label>
            <select value={modelInput} onChange={(e) => setModelInput(e.target.value)} className="w-full border border-line bg-white-soft px-2.5 py-2 text-xs outline-none focus:border-ink">
              {(cfg.models && cfg.models.length > 0 ? cfg.models : DEFAULT_MODELS).map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
          {cfgMsg && <p className="text-[0.72rem] text-olive">{cfgMsg}</p>}
          <div className="flex items-center gap-2">
            <button type="submit" disabled={savingCfg} className="btn btn-solid flex-1 !py-2 !text-[0.7rem]">
              {savingCfg ? "Đang lưu…" : "Lưu API Key"}
            </button>
            {cfg.source === "db" && (
              <button type="button" onClick={clearKey} className="btn btn-ghost !px-3 !py-2 !text-[0.7rem]">
                Gỡ key
              </button>
            )}
          </div>
        </form>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-line bg-paper/60 px-3.5 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => send(q)}
            disabled={loading}
            className="rounded-full border border-line bg-white-soft px-2.5 py-1 text-[0.68rem] text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[0.82rem] leading-relaxed">
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={
                m.role === "user"
                  ? "max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3.5 py-2.5 text-paper"
                  : `max-w-[92%] rounded-2xl rounded-bl-sm border px-3.5 py-2.5 ${m.error ? "border-clay/40 bg-clay/5 text-clay" : "border-line bg-paper/70 text-ink-2"}`
              }
            >
              {m.mutated && (
                <p className="mb-1.5 inline-flex items-center gap-1 rounded bg-olive/15 px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-wider text-olive">
                  <Database size={10} /> Đã cập nhật DB
                </p>
              )}
              {m.warning && <p className="mb-1.5 text-[0.7rem] text-clay">{m.warning}</p>}
              {m.role === "user" ? <p>{m.text}</p> : renderMarkdownLite(m.text)}

              {m.items && m.items.length > 0 && (
                <ul className="mt-2.5 divide-y divide-line border border-line bg-white-soft">
                  {m.items.map((it, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-[0.75rem]">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{it.label}</p>
                        {it.hint && <p className="truncate text-[0.66rem] text-mute">{it.hint}</p>}
                      </div>
                      <span className="shrink-0 font-medium text-ink">{it.value}</span>
                    </li>
                  ))}
                </ul>
              )}

              {m.href && (
                <Link href={m.href} className="mt-2 inline-flex items-center gap-1 text-[0.72rem] font-medium text-ink underline underline-offset-4">
                  Mở trang quản lý <ArrowUpRight size={12} />
                </Link>
              )}
            </div>
          </div>
        ))}
        {loading && <p className="text-xs text-mute">Đang suy nghĩ & truy vấn database…</p>}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-line bg-paper/40 p-3"
      >
        <div className="flex items-center gap-2 border border-line bg-white-soft px-3 py-1.5 focus-within:border-ink">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={cfg.configured ? "Nhắn tự nhiên với Gemini AI…" : "Ví dụ: giá bằng 290 nghìn, thống kê…"}
            className="w-full bg-transparent text-xs outline-none placeholder:text-mute"
            disabled={loading}
          />
          <button type="submit" disabled={loading || !input.trim()} aria-label="Gửi lệnh AI" className="grid h-8 w-8 shrink-0 place-items-center bg-ink text-paper disabled:opacity-40">
            <Send size={13} />
          </button>
        </div>
      </form>
    </aside>
  );
}
