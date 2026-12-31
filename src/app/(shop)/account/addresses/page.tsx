import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AddressManager } from "@/components/account/AccountClient";
export default async function Page() {
  const u = await requireUser();
  return <AddressManager addresses={await prisma.address.findMany({ where: { userId: u.id }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] })} />;
}
