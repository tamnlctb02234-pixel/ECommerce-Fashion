import { route, ok } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/session";

export const GET = route(async () => ok({ user: await getCurrentUser() }));
