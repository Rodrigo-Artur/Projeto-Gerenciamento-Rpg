#!/usr/bin/env bash
set -euo pipefail
umask 077
file="$HOME/.config/cloudflared/tunnel-token"
mkdir -p "$HOME/.config/cloudflared"
printf 'Cole o TOKEN do Cloudflare Tunnel ou o comando completo de instalacao e pressione Enter (a entrada fica oculta): '
IFS= read -r -s entrada
printf '\n'
token="${entrada##* }"
token="${token%\"}"
token="${token#\"}"
if [[ ! "$token" =~ ^[A-Za-z0-9_.=-]{60,}$ ]]; then
  echo 'Nao identifiquei um token valido. Nada foi salvo.'
  exit 1
fi
printf %s "$token" > "$file"
chmod 600 "$file"
unset entrada token
echo 'Token salvo com permissoes restritas. Avise no ChatGPT para ativar e testar o tunnel.'
