# Herramientas de desarrollo

`preview/` contiene las herramientas locales para revisar el frontend académico con datos ficticios y servir páginas públicas. Son independientes de las pruebas de regresión de `tests/` y no participan en el sitio publicado. El workflow de GitHub Pages empaqueta únicamente `src/frontend/`; el frontend no importa `devtools/`.

## Requisitos e instalación

Se necesitan Bash (Git Bash en Windows), Node.js 20 o posterior, npm, Playwright 1.65.2 y su Chromium, y un entorno gráfico compatible. Instalar las dependencias una vez, desde la raíz del repositorio:

```bash
cd devtools/preview
npm install
npx playwright install chromium
cd ../..
```

Las dependencias y el navegador se instalan para desarrollo; no se agregan al frontend ni se instalan automáticamente al iniciar. En Linux, si faltan bibliotecas del sistema para Chromium, instalarlas con `cd devtools/preview && npx playwright install-deps chromium`. Para iniciar la previsualización:

```bash
bash scripts/run_local.sh
bash scripts/run_local.sh --scenario progreso-parcial --port 5501
bash scripts/run_local.sh --help
```

El escenario predeterminado es `micropython-iot` y el puerto predeterminado es 5500; también se acepta un puerto numérico como `bash scripts/run_local.sh 5501`. Consultar [pruebas y validaciones](../docs/testing.md) para los siete escenarios. Se abre Chromium visible en el portal académico; cerrar el navegador o usar Ctrl+C para finalizar. El perfil temporal es independiente y se descarta al cerrar. El servidor escucha solo en `127.0.0.1` y sirve exclusivamente `src/frontend/`. Si el puerto está ocupado, elegir otro con `--port`. No abrir esa URL en un navegador externo al lanzador: la interceptación y el indicador pertenecen al contexto de Playwright.

Para páginas públicas también está disponible `bash scripts/run_local.sh --static --port 5501` (Python 3). Abrir la URL indicada y detener el servidor con Ctrl+C. Este modo no ofrece simulación ni aislamiento de red y no abre el navegador. El modo simulado falla de forma explícita si faltan dependencias o falla el lanzador; no cambia automáticamente al modo estático.

## Funcionamiento y límites

El lanzador intercepta las solicitudes del contexto antes de la red. Solo permite los recursos HTTP de su servidor local; responde a las rutas académicas conocidas de `https://api.quynza.co` con las fixtures y bloquea las demás. Los WebSockets se cierran, los service workers se bloquean y un proxy local que rechaza conexiones añade una barrera al tráfico de Chromium. El rótulo se inyecta en cada página, sin cambiar archivos publicados. No se reemplazan el cliente API, `QuynzaSession` ni las guardas de la aplicación.

Las fixtures representan la sesión, el ingreso y el cierre de un estudiante, la lectura del currículo y la lectura y escritura de progreso. La sesión simulada ya está activa salvo en los escenarios de sesión expirada y backend indisponible. Después de cerrar sesión o en sesión expirada se puede ingresar con **estudiante-demo** y **demo-local**, credenciales ficticias aceptadas únicamente por el simulador. La expiración inicial se representa con HTTP 401; tras el ingreso comienza una sesión ficticia válida durante ocho horas. Backend indisponible simula fallos de red en todas las rutas de backend reconocidas. En progreso parcial hay lecciones iniciales completadas en Lógica y MicroPython, e IoT sin comenzar. El progreso se modifica solo en memoria y se pierde al cerrar el lanzador. Los currículos proceden de los JSON locales de los tres cursos.

Las respuestas simuladas y datos ficticios están en `preview/fixtures/`. Para ampliar escenarios, añadir configuraciones y contratos allí, manteniendo el rechazo por defecto; los escenarios administrativos aún no están implementados. Las fuentes, bibliotecas CDN, enlaces y demás recursos externos se bloquean, por lo que pueden faltar tipografías, mapas o funcionalidades de los cursos y el aspecto puede diferir de producción. Solo se implementan los contratos enumerados: registro, contacto y administración no están simulados. Esta herramienta no valida el backend real, cookies, CORS, autenticación real, integración, seguridad ni fidelidad visual; tampoco reemplaza las pruebas automatizadas o la revisión en varios navegadores. No introducir datos ni credenciales reales.
