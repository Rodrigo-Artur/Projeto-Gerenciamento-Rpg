"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ResourceGauge } from "@/components/ui/resource-gauge";
import type { Resource } from "@/lib/server/campaignDatabase";

type Campaign = { id: string; name: string; description: string; role: "owner" | "player" };
type State = Omit<Campaign, "role"> & { editable: number; resources: Resource[]; players: { id: string; name: string }[] };

async function api(path = "", body?: object) {
  const response = await fetch("/api/campaigns" + path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "A operação falhou.");
  return data;
}

export function CampaignPanel() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selected, setSelected] = useState("");
  const [state, setState] = useState<State | null>(null);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState<Resource | null>(null);
  const current = state?.id === selected ? state : null;

  async function refresh() { setCampaigns((await api()).campaigns); }
  function report(error: unknown) { setError(error instanceof Error ? error.message : "A operação falhou."); }
  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); } catch (error) { report(error); }
  }

  useEffect(() => { void api().then((data) => setCampaigns(data.campaigns)).catch(report); }, []);
  useEffect(() => {
    if (!selected) return;
    const stream = new EventSource("/api/campaigns/" + selected);
    stream.onopen = () => setStatus("Sincronização ativa");
    stream.onmessage = (event) => setState(JSON.parse(event.data));
    let active = true;
    const revoke = () => {
      if (!active) return;
      stream.close();
      setState(null);
      setSelected("");
      setError("Seu acesso a esta campanha foi removido.");
      void refresh().catch(report);
    };
    stream.addEventListener("revoked", revoke);
    stream.onerror = () => {
      setStatus("Reconectando…");
      void fetch("/api/campaigns/" + selected, { cache: "no-store" }).then((response) => {
        if (response.status === 401 || response.status === 404) revoke();
      }).catch(() => {});
    };
    return () => { active = false; stream.close(); };
  }, [selected]);

  function submit(event: FormEvent<HTMLFormElement>, task: (values: FormData) => Promise<void>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(async () => { await task(new FormData(form)); form.reset(); });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <Link href="/" className="underline">Início</Link>
      <h1 className="text-3xl font-bold">Campanhas</h1>
      {error && <p role="alert">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <form className="space-y-2 rounded-lg border p-4" onSubmit={(event) => submit(event, async (values) => {
          const { campaign } = await api("", { name: values.get("name"), description: values.get("description") });
          setToken(""); setDraft(null); setSelected(campaign.id); await refresh();
        })}>
          <label className="block">Nome da campanha<input className="field w-full" name="name" required maxLength={80} /></label>
          <label className="block">Descrição<input className="field w-full" name="description" maxLength={500} /></label>
          <button className="primary-button">Criar campanha</button>
        </form>
        <form className="space-y-2 rounded-lg border p-4" onSubmit={(event) => submit(event, async (values) => {
          const { campaignId } = await api("/join", { action: "accept", token: String(values.get("token")).trim() });
          setToken(""); setDraft(null); setSelected(campaignId); await refresh();
        })}>
          <label className="block">Código do convite<input className="field w-full" name="token" required maxLength={43} /></label>
          <button className="secondary-button">Entrar como jogador</button>
        </form>
      </div>
      <nav aria-label="Minhas campanhas" className="flex flex-wrap gap-2">
        {campaigns.map((item) => <button type="button" className="secondary-button" key={item.id} aria-pressed={item.id === selected}
          onClick={() => { setToken(""); setDraft(null); setSelected(item.id); }}>{item.name} · {item.role === "owner" ? "Mestre" : "Jogador"}</button>)}
      </nav>
      {selected && <p role="status">{status || "Conectando…"}</p>}
      {current && <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-2xl font-semibold">{current.name}</h2>
        {current.description && <p>{current.description}</p>}
        {Boolean(current.editable) && <>
          <div className="flex flex-wrap gap-2">
            <button className="secondary-button" onClick={() => void run(async () => setToken((await api("/" + selected, { action: "invite" })).token))}>Gerar convite</button>
            <button className="secondary-button" onClick={() => void run(async () => { await api("/" + selected, { action: "revoke" }); setToken(""); })}>Revogar convite</button>
          </div>
          {token && <label className="block">Código de uso único, válido por 24 horas<input className="field w-full" readOnly value={token} /></label>}
          {current.players.map((player) => <div key={player.id} className="flex items-center gap-2">
            <span>{player.name}</span><button className="secondary-button" onClick={() => void run(async () => {
              await api("/" + selected, { action: "revoke", playerId: player.id });
            })}>Remover acesso</button>
          </div>)}
        </>}
        <h3 className="text-lg font-semibold">Recursos compartilhados</h3>
        <ul className="flex flex-wrap gap-4">
          {current.resources.map((resource) => <li key={resource.id}>
            <ResourceGauge current={resource.value} maximum={resource.max} label={resource.name} />
            <p>{resource.name} · {resource.value}/{resource.max}</p>
            {Boolean(current.editable) && <a className="secondary-button" download="recurso-owlbear.json"
              href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
                format: "mesa-resource-v1", campaign: current.id, id: resource.id, name: resource.name,
                value: resource.value, max: resource.max,
              }))}>Exportar para Owlbear</a>}
            {Boolean(current.editable) && <button className="secondary-button" onClick={() => setDraft(resource)}>Editar {resource.name}</button>}
          </li>)}
        </ul>
        {Boolean(current.editable) && <form key={draft?.id || "new"} className="flex flex-wrap items-end gap-2" onSubmit={(event) => submit(event, async (values) => {
          await api("/" + selected, {
            action: "resource", id: draft?.id || crypto.randomUUID(), name: values.get("resource"),
            value: Number(values.get("value")), max: Number(values.get("max")),
          });
          setDraft(null);
        })}>
          <label>Recurso<input className="field block" name="resource" required maxLength={80} defaultValue={draft?.name} placeholder="Ex.: PV, Mana ou Ki" /></label>
          <label>Atual<input className="field block" type="number" name="value" min={0} max={1000000} required defaultValue={draft?.value} /></label>
          <label>Máximo<input className="field block" type="number" name="max" min={1} max={1000000} required defaultValue={draft?.max} /></label>
          <button className="primary-button">{draft ? "Salvar recurso" : "Adicionar recurso"}</button>
          {draft && <button type="button" className="secondary-button" onClick={() => setDraft(null)}>Cancelar</button>}
        </form>}
      </section>}
    </main>
  );
}
