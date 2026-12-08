#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${1:-5500}"

cd "$ROOT_DIR/src/frontend"

if [[ ! -f index.html ]]; then
    echo "ERROR: No se encontró index.html."
    exit 1
fi

echo "========================================"
echo "Quynza Technologies - Frontend local"
echo "========================================"
echo "Directorio: $(pwd)"
echo "URL: http://localhost:$PORT/"
echo "Presiona Ctrl+C para detener el servidor."
echo "========================================"

if command -v python3 >/dev/null 2>&1 && python3 --version >/dev/null 2>&1; then
    exec python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v py >/dev/null 2>&1 && py -3 --version >/dev/null 2>&1; then
    exec py -3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v python >/dev/null 2>&1 && python --version 2>&1 | grep -q '^Python 3'; then
    exec python -m http.server "$PORT" --bind 127.0.0.1
else
    echo "ERROR: Python 3 no está disponible."
    echo "Instala Python 3 o utiliza Live Server de VS Code."
    exit 1
fi
