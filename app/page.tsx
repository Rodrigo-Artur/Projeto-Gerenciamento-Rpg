import { redirect } from "next/navigation";
import Link from "next/link";
import { SystemWorkspace } from "@/components/system/SystemWorkspace";
import { AccountWelcome } from "@/components/auth/AccountWelcome";
import { currentUser } from "@/lib/server/currentUser";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.isLegacyOwner) return <><Link className="block p-4 underline" href="/campaigns">Minhas campanhas</Link><AccountWelcome user={user} /></>;
  return <><Link className="block p-2 underline" href="/campaigns">Minhas campanhas</Link><SystemWorkspace /></>;
}
