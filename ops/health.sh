#!/usr/bin/env bash
set -euo pipefail
name="mooniserver-mesa"
if ! docker inspect "$name" >/dev/null 2>&1; then
  echo "Container $name ainda nao criado; nenhuma acao."
  exit 0
fi
status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$name")"
case "$status" in
  healthy|starting) echo "Mesa do Mestre: $status" ;;
  unhealthy)
    echo "Mesa do Mestre: unhealthy; reiniciando container..."
    docker restart "$name"
    ;;
  none) echo "Aviso: sem healthcheck" ;;
  *) echo "Status desconhecido: $status"; exit 1 ;;
esac
