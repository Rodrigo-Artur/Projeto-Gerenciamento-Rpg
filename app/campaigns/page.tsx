import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/currentUser";
import { CampaignPanel } from "./panel";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  if (!(await currentUser())) redirect("/login");
  return <CampaignPanel />;
}
