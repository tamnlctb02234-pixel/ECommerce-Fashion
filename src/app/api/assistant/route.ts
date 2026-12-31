import { z } from "zod";
import { route, ok, readJson } from "@/lib/http";
import { prisma } from "@/lib/db";
import { baseWhere } from "@/lib/services/catalog";
import { getAiConfig, listAvailableGeminiModels } from "@/lib/admin/ai-config";
import { formatMoney } from "@/lib/money";
import { CURRENCY } from "@/lib/env";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(800),
});

type RecProduct = {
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

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

function toRec(p: {
  id: string;
  slug: string;
  name: string;
  priceMinor: number | null;
  currency: string;
  category: { name: string } | null;
  images: { url: string }[];
  variants: { id: string; inventory: { quantity: number } | null }[];
}): RecProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    priceMinor: p.priceMinor,
    currency: p.currency,
    image: p.images[0]?.url ?? null,
    variantId: p.variants[0]?.id ?? null,
    stock: p.variants[0]?.inventory?.quantity ?? 0,
    category: p.category?.name ?? null,
  };
}

export const POST = route(async (req: Request) => {
  const { message } = bodySchema.parse(await readJson(req));
  const n = norm(message);

  const [products, coupons] = await Promise.all([
    prisma.product.findMany({
      where: { ...baseWhere(), priceMinor: { not: null } },
      include: {
        category: { select: { name: true } },
        brand: { select: { name: true } },
        detail: true,
        images: { orderBy: { position: "asc" }, take: 1 },
        variants: { include: { inventory: true }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.coupon.findMany({ where: { isActive: true }, take: 5 }),
  ]);

  // Lọc gợi ý nhanh theo từ khóa / ngân sách
  let matched = products.filter((p) => {
    const hay = norm(`${p.name} ${p.category?.name ?? ""} ${p.detail?.color ?? ""} ${p.detail?.material ?? ""} ${p.detail?.fit ?? ""}`);
    const words = n.split(/\s+/).filter((w) => w.length >= 2 && !["cho", "toi", "muon", "tim", "san", "pham", "co", "khong", "gia", "duoi", "tren", "mot", "cai", "mua"].includes(w));
    return words.some((w) => hay.includes(w));
  });

  const underMatch = message.match(/(?:dưới|<=|<|tầm|khoảng)\s*([\d.,]+)\s*(k|nghìn|ngàn|tr|triệu)?/i);
  if (underMatch) {
    const num = Number(underMatch[1].replace(/[.,]/g, ""));
    const unit = (underMatch[2] || "").toLowerCase();
    const maxVnd = unit.startsWith("tr") ? num * 1_000_000 : unit.startsWith("k") || unit.startsWith("ng") ? num * 1_000 : num;
    if (Number.isFinite(maxVnd) && maxVnd > 0) {
      const pool = matched.length > 0 ? matched : products;
      matched = pool.filter((p) => p.priceMinor != null && p.priceMinor <= maxVnd);
    }
  }

  const recs = (matched.length > 0 ? matched : products).slice(0, 3).map(toRec);

  // Thử trả lời tự nhiên bằng Gemini nếu admin đã gắn API key
  const cfg = await getAiConfig();
  if (cfg.apiKey) {
    try {
      const catalogSummary = products
        .slice(0, 15)
        .map(
          (p) =>
            `- ${p.name} | Giá: ${formatMoney(p.priceMinor, p.currency)} | Danh mục: ${p.category?.name ?? "—"} | Kho: ${p.variants[0]?.inventory?.quantity ?? 0} | Chất liệu: ${p.detail?.material ?? "—"} | Màu: ${p.detail?.color ?? "—"} | Size: ${p.detail?.sizeGuide ?? p.quantityLabel ?? "—"}`,
        )
        .join("\n");
      const couponSummary = coupons
        .map((c) => `- ${c.code}: giảm ${c.type === "PERCENT" ? `${c.value}%` : formatMoney(c.value, CURRENCY)} (đơn từ ${formatMoney(c.minSubtotal, CURRENCY)})`)
        .join("\n");

      const models = [cfg.model];
      const modelTry = async (m: string) => {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text:
                      "Bạn là trợ lý tư vấn mua sắm thân thiện của shop thời trang tối giản Atelier Mode (Việt Nam, VNĐ). " +
                      "Trả lời ngắn gọn (2–4 câu), tự nhiên, chỉ dựa vào dữ liệu sản phẩm thật bên dưới:\n" +
                      catalogSummary +
                      "\nMã giảm giá đang chạy:\n" +
                      (couponSummary || "Hiện chưa có mã") +
                      "\nChính sách: Ship tiêu chuẩn 30.000₫, nhanh 50.000₫, miễn phí từ 500.000₫. Đổi trả trong 7 ngày. Thanh toán COD kiểm tra hàng khi nhận.",
                  },
                ],
              },
              contents: [{ role: "user", parts: [{ text: message }] }],
            }),
          },
        );
        if (!res.ok) throw new Error(String(res.status));
        const j = await res.json();
        return j?.candidates?.[0]?.content?.parts?.map((x: { text?: string }) => x.text ?? "").join("").trim();
      };

      let reply: string | undefined;
      try {
        reply = await modelTry(models[0]);
      } catch {
        const avail = await listAvailableGeminiModels(cfg.apiKey);
        if (avail[0]?.id) reply = await modelTry(avail[0].id);
      }

      if (reply) return ok({ reply, products: recs });
    } catch {
      // Fallback sang trả lời thông minh từ DB
    }
  }

  // Fallback cục bộ từ database thực
  if (n.includes("ship") || n.includes("van chuyen") || n.includes("giao hang")) {
    return ok({
      reply: "Atelier Mode giao hàng toàn quốc: phí tiêu chuẩn **30.000₫**, giao nhanh **50.000₫** và **miễn phí vận chuyển** cho đơn từ **500.000₫**. Hỗ trợ thanh toán COD và kiểm tra hàng khi nhận.",
      products: [],
    });
  }
  if (n.includes("doi tra") || n.includes("bao hanh")) {
    return ok({
      reply: "Bạn được hỗ trợ **đổi size/mẫu hoặc trả hàng trong 7 ngày** kể từ khi nhận hàng nếu sản phẩm còn nguyên tem mác.",
      products: [],
    });
  }
  if (n.includes("ma giam") || n.includes("khuyen mai") || n.includes("voucher") || n.includes("coupon")) {
    const text =
      coupons.length > 0
        ? coupons.map((c) => `• **${c.code}**: giảm ${c.type === "PERCENT" ? `${c.value}%` : formatMoney(c.value, CURRENCY)} (đơn từ ${formatMoney(c.minSubtotal, CURRENCY)})`).join("\n")
        : "Hiện tại cửa hàng chưa có mã giảm giá nào đang hoạt động.";
    return ok({ reply: `Các mã ưu đãi đang áp dụng:\n${text}`, products: [] });
  }

  return ok({
    reply:
      matched.length > 0
        ? `Mình tìm thấy **${matched.length} sản phẩm** phù hợp cho bạn! Bạn có thể bấm xem chi tiết hoặc thêm thẳng vào giỏ bên dưới.`
        : "Mình gợi ý một vài món đồ tối giản nổi bật nhất tại Atelier Mode cho bạn:",
    products: recs,
  });
});
