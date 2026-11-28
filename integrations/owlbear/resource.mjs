export const metadataKey = "br.com.rodrigoartur.mesa/recurso-v1";

export function parseResource(input) {
  const id = /^[a-zA-Z0-9_-]{1,64}$/;
  if (input?.format !== "mesa-resource-v1" || typeof input.campaign !== "string" || !id.test(input.campaign)
    || typeof input.id !== "string" || !id.test(input.id)
    || typeof input.name !== "string" || !input.name.trim() || input.name.length > 80
    || !Number.isSafeInteger(input.max) || input.max < 1 || input.max > 1000000
    || !Number.isSafeInteger(input.value) || input.value < 0 || input.value > input.max) {
    throw new Error("Arquivo de recurso inválido.");
  }
  return {format: input.format, campaign: input.campaign, id: input.id, name: input.name.trim(), value: input.value, max: input.max};
}

export function applyResource(item, snapshot) {
  const data = parseResource(snapshot);
  const old = item.metadata[metadataKey];
  if (old && (old.campaign !== data.campaign || old.id !== data.id)) {
    throw new Error("Desvincule o recurso anterior antes de trocar.");
  }
  item.metadata[metadataKey] = data;
}
