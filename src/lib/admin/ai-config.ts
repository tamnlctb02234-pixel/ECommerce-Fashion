import { prisma } from "@/lib/db";

export const AI_KEY_SETTING = "ai_gemini_api_key";
export const AI_MODEL_SETTING = "ai_gemini_model";
export const DEFAULT_AI_MODEL = "gemini-3.5-flash-lite";

export const FALLBACK_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Nhanh & mới nhất)" },
  { id: "gemini-3.8-flash", label: "gemini-3.8-flash (Mạnh & thông minh)" },
  { id: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
  { id: "gemini-2.5-flash", label: "gemini-2.5-flash" },
];

export async function getAiConfig() {
  const rows = await prisma.setting.findMany({
    where: { key: { in: [AI_KEY_SETTING, AI_MODEL_SETTING] } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const dbKey = map.get(AI_KEY_SETTING) || "";
  const envKey = process.env.GEMINI_API_KEY || "";
  const activeKey = dbKey || envKey;
  return {
    apiKey: activeKey,
    source: dbKey ? ("db" as const) : envKey ? ("env" as const) : ("none" as const),
    model: map.get(AI_MODEL_SETTING) || process.env.GEMINI_MODEL || DEFAULT_AI_MODEL,
  };
}

/**
 * Gọi Gemini ListModels để lấy danh sách model thực tế khả dụng với API key hiện tại.
 */
export async function listAvailableGeminiModels(apiKey: string): Promise<{ id: string; label: string }[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return FALLBACK_MODELS;
    const json = await res.json();
    const raw: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }> =
      json?.models ?? [];

    const filtered = raw
      .filter(
        (m) =>
          m.name?.startsWith("models/gemini-") &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          !m.name.includes("embedding") &&
          !m.name.includes("imagen") &&
          !m.name.includes("tts") &&
          !m.name.includes("audio"),
      )
      .map((m) => {
        const id = m.name!.replace(/^models\//, "");
        return { id, label: m.displayName ? `${id} — ${m.displayName}` : id };
      });

    if (filtered.length === 0) return FALLBACK_MODELS;

    // Ưu tiên flash / flash-lite lên đầu để phản hồi nhanh cho Admin Copilot.
    filtered.sort((a, b) => {
      const score = (id: string) => {
        if (id.includes("3.5-flash-lite")) return 0;
        if (id.includes("3.8-flash")) return 1;
        if (id.includes("flash-lite")) return 2;
        if (id.includes("flash")) return 3;
        return 4;
      };
      return score(a.id) - score(b.id) || b.id.localeCompare(a.id);
    });

    return filtered.slice(0, 12);
  } catch {
    return FALLBACK_MODELS;
  }
}
