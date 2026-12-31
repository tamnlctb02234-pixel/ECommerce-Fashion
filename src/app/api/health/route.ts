import { route, ok } from "@/lib/http";
import { prisma } from "@/lib/db";

export const GET = route(async () => {
  await prisma.$queryRaw`SELECT 1`;
  return ok({ status: "ok" });
});
