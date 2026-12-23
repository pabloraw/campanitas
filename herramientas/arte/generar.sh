#!/usr/bin/env bash
# Genera UNA imagen con Codex y la deja en assets/originales/<nombre>.png
# Uso: herramientas/arte/generar.sh <nombre> <archivo-con-el-prompt> [referencia.png ...]
# El sandbox de Codex no puede escribir en el proyecto: copiamos el resultado
# desde ~/.codex/generated_images/<sesión>/. Se puede lanzar en paralelo.
set -uo pipefail
cd "$(dirname "$0")/../.."
nombre="$1"; prompt_file="$2"; shift 2
refs=(); for r in "$@"; do refs+=(--image "$r"); done
log="$(mktemp)"
prompt="\$imagegen Crea UNA sola imagen de mapa de bits con el modelo de imagen (nunca con código, SVG ni canvas). No ejecutes comandos ni intentes copiar el archivo: basta con generarla. $(cat "$prompt_file")"
timeout 400 codex exec --json -C "$(pwd)" -s workspace-write --skip-git-repo-check "${refs[@]}" -- "$prompt" </dev/null >"$log" 2>&1
sesion="$(grep -o '"thread_id":"[^"]*"' "$log" | head -1 | cut -d'"' -f4)"
img="$(ls -t "$HOME/.codex/generated_images/$sesion"/*.png 2>/dev/null | head -1)"
if [ -z "$sesion" ] || [ -z "$img" ]; then echo "FALLO $nombre (registro: $log)"; tail -c 1500 "$log"; exit 1; fi
mkdir -p assets/originales
destino="assets/originales/$nombre.png"
[ -e "$destino" ] && mv "$destino" "assets/originales/$nombre.descartada-$(date +%s).png"
cp "$img" "$destino"; rm -f "$log"
echo "OK $destino $(identify -format '%wx%h' "$destino")"
