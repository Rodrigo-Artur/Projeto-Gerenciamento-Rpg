import OBR from "@owlbear-rodeo/sdk";
import {applyResource, metadataKey, parseResource} from "./resource.mjs";

const el = (id) => document.getElementById(id);
async function selected() {
  const ids = await OBR.player.getSelection();
  if (ids?.length !== 1 || !(await OBR.scene.isReady())) throw new Error("Selecione um token na cena.");
  const [item] = await OBR.scene.items.getItems(ids);
  if (item?.type !== "IMAGE" || item.layer !== "CHARACTER") throw new Error("Selecione um token de personagem.");
  return item;
}

let generation = 0;
async function render() {
  const version = ++generation;
  try {
    const item = await selected();
    const resource = item.metadata[metadataKey];
    const data = resource ? parseResource(resource) : null;
    if (version !== generation) return;
    el("status").textContent = data ? item.name + " · " + data.name + ": " + data.value + "/" + data.max : item.name + " · Sem recurso vinculado";
    el("meter").hidden = !data;
    if (data) { el("meter").max = data.max; el("meter").value = data.value; el("meter").setAttribute("aria-label", data.name); }
  } catch (error) {
    if (version !== generation) return;
    el("status").textContent = error.message;
    el("meter").hidden = true;
  }
}

async function edit(remove) {
  try {
    if (await OBR.player.getRole() !== "GM") throw new Error("Apenas o mestre da sala pode vincular recursos.");
    const item = await selected();
    let data;
    if (!remove) {
      const file = el("file").files[0];
      const pasted = el("snapshot").value.trim();
      if ((!file && !pasted) || (file && file.size > 4096)) throw new Error("Escolha o arquivo exportado pelo Mesa do Mestre.");
      data = parseResource(JSON.parse(file ? await file.text() : pasted));
    }
    await OBR.scene.items.updateItems([item.id], (items) => {
      for (const token of items) {
        if (remove) delete token.metadata[metadataKey];
        else applyResource(token, data);
      }
    });
    el("result").textContent = remove ? "Vínculo removido." : "Recurso aplicado ao token.";
    await render();
  } catch (error) { el("result").textContent = error.message; }
}

OBR.onReady(async () => {
  el("controls").hidden = (await OBR.player.getRole()) !== "GM";
  el("apply").onclick = () => edit(false);
  el("remove").onclick = () => edit(true);
  OBR.player.onChange(render);
  OBR.scene.items.onChange(render);
  OBR.scene.onReadyChange(render);
  await render();
});
