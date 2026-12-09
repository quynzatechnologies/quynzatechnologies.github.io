#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
port=5500
scenario=micropython-iot
static=false
scenario_set=false
port_set=false

usage() {
    cat <<'EOF'
Uso: bash scripts/run_local.sh [--scenario ESCENARIO] [--port PUERTO]
       bash scripts/run_local.sh --static [--port PUERTO]
       bash scripts/run_local.sh [PUERTO]

Por defecto abre el portal académico en Chromium aislado con backend simulado.
Opciones:
  --scenario ESCENARIO  Selecciona el escenario (por defecto: micropython-iot).
  --port PUERTO         Puerto local entre 1 y 65535 (por defecto: 5500).
  --static              Servidor estático para páginas públicas, sin simulación
                        ni aislamiento de red; no abre el navegador.
  --help                Muestra esta ayuda.

Escenarios: admin-local, micropython-iot, logica, tres-cursos, progreso-parcial, sin-cursos, sin-sesion,
            backend-indisponible, sesion-expirada, activacion-limite,
            activacion-incierta-con-derechos, activacion-incierta-sin-cambios.
Instalación y límites: devtools/README.md. Detener con Ctrl+C.
EOF
}

while (($#)); do
    case "$1" in
        --help) usage; exit 0 ;;
        --static) static=true; shift ;;
        --scenario|--port)
            option="$1"
            if (($# < 2)) || [[ "$2" == --* ]]; then
                echo "ERROR: $option necesita un valor." >&2; exit 1
            fi
            if [[ "$option" == --scenario ]]; then
                scenario="$2"; scenario_set=true
            else
                if "$port_set"; then echo 'ERROR: puerto especificado más de una vez.' >&2; exit 1; fi
                port="$2"; port_set=true
            fi
            shift 2 ;;
        [0-9]*)
            if "$port_set"; then echo 'ERROR: puerto especificado más de una vez.' >&2; exit 1; fi
            port="$1"; port_set=true; shift ;;
        *) echo "ERROR: argumento desconocido: $1. Usa --help." >&2; exit 1 ;;
    esac
done

if [[ ! "$port" =~ ^[0-9]{1,5}$ ]] || ((10#$port < 1 || 10#$port > 65535)); then
    echo 'ERROR: el puerto debe ser un número entre 1 y 65535.' >&2; exit 1
fi
port=$((10#$port))

if "$static"; then
    if "$scenario_set"; then echo 'ERROR: --scenario no se utiliza con --static.' >&2; exit 1; fi
    if command -v python3 >/dev/null 2>&1 && python3 --version >/dev/null 2>&1; then
        python=(python3)
    elif command -v py >/dev/null 2>&1 && py -3 --version >/dev/null 2>&1; then
        python=(py -3)
    elif command -v python >/dev/null 2>&1 && python --version 2>&1 | grep -q '^Python 3'; then
        python=(python)
    else
        echo 'ERROR: falta Python 3. Instálalo desde https://www.python.org/downloads/.' >&2
        echo 'Ejemplos: Windows: winget install -e --id Python.Python.3.12; Debian/Ubuntu: sudo apt-get install python3' >&2
        exit 1
    fi
    echo 'AVISO: modo estático para páginas públicas; no ofrece simulación ni aislamiento de red.'
    echo "URL: http://127.0.0.1:$port/ — Ctrl+C para detener."
    cd "$ROOT_DIR/src/frontend"
    exec "${python[@]}" "$ROOT_DIR/devtools/preview/static-server.py" "$port"
fi

if ! command -v node >/dev/null 2>&1; then
    echo 'ERROR: falta Node.js 20 o posterior. Instálalo desde https://nodejs.org/ (incluye npm).' >&2
    echo 'Ejemplo en Windows: winget install -e --id OpenJS.NodeJS.LTS' >&2
    exit 1
fi
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
    echo 'ERROR: se necesita Node.js 20 o posterior. Actualízalo desde https://nodejs.org/.' >&2
    exit 1
fi
exec node "$ROOT_DIR/devtools/preview/preview-launcher.cjs" "$scenario" "$port"
