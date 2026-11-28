import { z } from "zod";
import { currentUser } from "@/lib/server/currentUser";
import { acceptCampaignInvite, campaignState, issueCampaignInvite, revokeCampaignAccess, saveCampaignResource } from "@/lib/server/campaignDatabase";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "private, no-store" };
function json(body: unknown, status = 200) { return Response.json(body, { status, headers }); }

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite") }).strict(),
  z.object({ action: z.literal("revoke"), playerId: z.string().max(64).optional() }).strict(),
  z.object({ action: z.literal("accept"), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict(),
  z.object({ action: z.literal("resource"), id: z.string().regex(/^[a-z0-9_-]{1,40}$/), name: z.string().trim().min(1).max(80), value: z.number().int().min(0).max(1000000), max: z.number().int().min(1).max(1000000) }).strict(),
]);

export async function POST(request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return json({ error: "Faça login." }, 401);
  if (request.headers.get("origin") !== new URL(process.env.AUTH_URL || request.url).origin) return json({ error: "Origem inválida." }, 403);
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Dados inválidos." }, 400);
  const { id } = await context.params;
  const input = parsed.data;
  const denied = () => json({ error: "Campanha ou convite indisponível." }, 404);
  switch (input.action) {
    case "accept": {
      if (id !== "join") return denied();
      const campaignId = acceptCampaignInvite(input.token, user.id);
      return campaignId ? json({ campaignId }) : denied();
    }
    case "invite": {
      const token = issueCampaignInvite(id, user.id);
      return token ? json({ token }, 201) : denied();
    }
    case "revoke": return revokeCampaignAccess(id, user.id, input.playerId) ? json({ ok: true }) : denied();
    case "resource":
      if (input.value > input.max) return json({ error: "O valor atual excede o máximo." }, 400);
      return saveCampaignResource(id, user.id, input) ? json({ ok: true }) : denied();
  }
}

export async function GET(request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return json({ error: "Faça login." }, 401);
  const { id } = await context.params;
  const initial = campaignState(id, user.id);
  if (!initial) return json({ error: "Campanha indisponível." }, 404);
  if (!request.headers.get("accept")?.includes("text/event-stream")) return json(initial);

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const stop = () => {
        if (timer === undefined) return;
        clearInterval(timer);
        timer = undefined;
        request.signal.removeEventListener("abort", stop);
        controller.close();
      };
      let previous = JSON.stringify(initial);
      controller.enqueue(encoder.encode(`data: ${previous}\n\n`));
      const deadline = Date.now() + 30000;
      timer = setInterval(() => {
        try {
          const state = campaignState(id, user.id);
          if (!state) {
            controller.enqueue(encoder.encode("event: revoked\ndata: {}\n\n"));
            stop();
            return;
          }
          if (Date.now() >= deadline) { stop(); return; }
          const next = JSON.stringify(state);
          if (next !== previous) {
            previous = next;
            controller.enqueue(encoder.encode(`data: ${next}\n\n`));
          }
        } catch { stop(); }
      }, 1000);
      request.signal.addEventListener("abort", stop, { once: true });
      if (request.signal.aborted) stop();
    },
    cancel() { clearInterval(timer); timer = undefined; },
  });
  return new Response(stream, { headers: { ...headers, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" } });
}
