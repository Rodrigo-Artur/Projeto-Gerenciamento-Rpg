import { z } from "zod";
import { createCampaign, campaignList } from "@/lib/server/campaignDatabase";
import { currentUser } from "@/lib/server/currentUser";

export const runtime = "nodejs";

const campaignInput = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(""),
}).strict();

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const user = await currentUser();
  if (!user) return json({ error: "Faça login." }, 401);
  return json({ campaigns: campaignList(user.id) });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return json({ error: "Faça login." }, 401);
  const origin = new URL(process.env.AUTH_URL || request.url).origin;
  if (request.headers.get("origin") !== origin) {
    return json({ error: "Origem inválida." }, 403);
  }
  const input = campaignInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return json({ error: "Dados da campanha inválidos." }, 400);
  const { name, description } = input.data;
  return json({ campaign: createCampaign(user.id, name, description) }, 201);
}
