import { z } from "zod";
import { route, ok, readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  AI_KEY_SETTING,
  AI_MODEL_SETTING,
  FALLBACK_MODELS,
  getAiConfig,
  listAvailableGeminiModels,
} from "@/lib/admin/ai-config";

const schema = z.object({
  apiKey: z.string().trim().max(300).optional(),
  model: z.string().trim().min(2).max(80).optional(),
  clearKey: z.boolean().optional(),
});

function mask(key: string): string {
  if (key.length <= 8) return "••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

async function payload() {
  const cfg = await getAiConfig();
  const models = cfg.apiKey ? await listAvailableGeminiModels(cfg.apiKey) : FALLBACK_MODELS;
  return {
    configured: Boolean(cfg.apiKey),
    source: cfg.source,
    maskedKey: cfg.apiKey ? mask(cfg.apiKey) : null,
    model: cfg.model,
    models,
  };
}

export const GET = route(async () => {
  await requireAdmin();
  return ok(await payload());
});

export const POST = route(async (req: Request) => {
  await requireAdmin();
  const d = schema.parse(await readJson(req));

  if (d.clearKey) {
    await prisma.setting.deleteMany({ where: { key: AI_KEY_SETTING } });
  } else if (d.apiKey && d.apiKey.length > 0) {
    await prisma.setting.upsert({
      where: { key: AI_KEY_SETTING },
      create: { key: AI_KEY_SETTING, value: d.apiKey },
      update: { value: d.apiKey },
    });
  }

  if (d.model) {
    await prisma.setting.upsert({
      where: { key: AI_MODEL_SETTING },
      create: { key: AI_MODEL_SETTING, value: d.model },
      update: { value: d.model },
    });
  }

  return ok(await payload());
});
