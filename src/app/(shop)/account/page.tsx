import { requireUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/account/AccountClient";
export default async function Page() { const u = await requireUser(); return <ProfileForm name={u.name} phone={u.phone ?? ""} email={u.email} />; }
