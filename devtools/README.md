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

Antes de la primera previsualización simulada, preparar por separado la caché del editor desde la raíz (requiere conexión HTTPS):

```bash
npm --prefix devtools/preview run prepare-resources
```

El comando descarga Ace 1.23.4, Skulpt y su biblioteca estándar 1.2.0, más los módulos de Ace para Python y el tema Chrome. Verifica los tres archivos principales con los SRI del HTML y los módulos con los SRI publicados por la API oficial de cdnjs para Ace 1.23.4. Node mantiene la validación TLS; un error de descarga o de integridad detiene la preparación. `preview/resources.cjs` fija las URL y los SRI principales; la caché ignorada `preview/resource-cache/` guarda los bytes y `integrity.json` con los SRI verificados, que se vuelven a comprobar antes de iniciar. Los SRI adicionales todavía se consultan por HTTPS en cada preparación: no se localizaron huellas oficiales verificables para fijarlas en el manifiesto sin consultar la respuesta real. Conservar y comparar `integrity.json` entre instalaciones permite identificar variaciones del proveedor. Si se fijan en `preview/resources.cjs` después de verificar su procedencia, el preparador deja de consultar los metadatos. Si faltan archivos o no coinciden, revisar el error; el arranque nunca descarga recursos automáticamente. Una discrepancia con el SRI del HTML no se debe eludir.

El endpoint de versión admite el filtro `fields`: se solicitan `name`, `version`, `files` y `sri`; `sri` es un mapa indexado por la ruta exacta del archivo. Se aceptan huellas SHA-256, SHA-384 y SHA-512 en Base64 canónico. Los diagnósticos distinguen HTTP, JSON inválido, lista de archivos o campo SRI ausentes, archivo no encontrado, formato o algoritmo no admitido y discrepancia de integridad. Para inspeccionar manualmente la respuesta oficial sin descargar los recursos, el responsable puede ejecutar en PowerShell:

```powershell
$metadata = Invoke-RestMethod 'https://api.cdnjs.com/libraries/ace/1.23.4?fields=name,version,files,sri'
$metadata | Select-Object name, version
'mode-python.js', 'theme-chrome.js' | ForEach-Object { [pscustomobject]@{ file = $_; present = $metadata.files -contains $_; sri = $metadata.sri.$_ } }
```

Tras revisar la identidad, las rutas y las huellas publicadas, se pueden agregar los valores SRI a los dos recursos correspondientes en `preview/resources.cjs` y revisar el cambio. No sustituirlos por hashes calculados únicamente a partir de los archivos descargados.

`package-lock.json` ya no está excluido. Si falta o necesita actualizarse, el responsable puede generarlo desde `devtools/preview/` con `npm install --package-lock-only`, revisar el diff e incluirlo en control de versiones. Para instalar una vez que exista el lockfile, usar `npm ci` en lugar de `npm install`; instalar Chromium sigue siendo un paso separado.

Después de preparar la caché, iniciar desde la raíz:

```bash
bash scripts/run_local.sh
bash scripts/run_local.sh --scenario progreso-parcial --port 5501
bash scripts/run_local.sh --help
```

El escenario predeterminado es `micropython-iot` y el puerto predeterminado es 5500; también se acepta un puerto numérico como `bash scripts/run_local.sh 5501`. Consultar [pruebas y validaciones](../docs/testing.md) para los siete escenarios. Se abre Chromium visible en el portal académico; cerrar el navegador o usar Ctrl+C para finalizar. El perfil temporal es independiente y se descarta al cerrar. El servidor escucha solo en `127.0.0.1` y sirve exclusivamente `src/frontend/`. Si el puerto está ocupado, elegir otro con `--port`. No abrir esa URL en un navegador externo al lanzador: la interceptación y el indicador pertenecen al contexto de Playwright.

Para páginas públicas también está disponible `bash scripts/run_local.sh --static --port 5501` (Python 3). Abrir la URL indicada y detener el servidor con Ctrl+C. Este modo no ofrece simulación ni aislamiento de red y no abre el navegador. El modo simulado falla de forma explícita si faltan dependencias o falla el lanzador; no cambia automáticamente al modo estático.

## Funcionamiento y límites

El lanzador intercepta las solicitudes del contexto antes de la red. Permite los recursos HTTP de su servidor local y responde exclusivamente desde memoria a las cinco URL exactas de la caché educativa verificada; no autoriza los dominios CDN en general. Responde a las rutas académicas conocidas de `https://api.quynza.co` con las fixtures y bloquea las demás. Los WebSockets se cierran, los service workers se bloquean y un proxy local que rechaza conexiones añade una barrera al tráfico de Chromium. El rótulo se inyecta en cada página, sin cambiar archivos publicados. No se reemplazan el cliente API, `QuynzaSession` ni las guardas de la aplicación.

Las fixtures representan la sesión, el ingreso y el cierre de un estudiante, la lectura del currículo y la lectura y escritura de progreso. La sesión simulada ya está activa salvo en los escenarios de sesión expirada y backend indisponible. Después de cerrar sesión o en sesión expirada se puede ingresar con **estudiante-demo** y **demo-local**, credenciales ficticias aceptadas únicamente por el simulador. La expiración inicial se representa con HTTP 401; tras el ingreso comienza una sesión ficticia válida durante ocho horas. Backend indisponible simula fallos de red en todas las rutas de backend reconocidas. En progreso parcial hay lecciones iniciales completadas en Lógica y MicroPython, e IoT sin comenzar. El progreso se modifica solo en memoria y se pierde al cerrar el lanzador. Los currículos proceden de los JSON locales de los tres cursos.

Las respuestas simuladas y datos ficticios están en `preview/fixtures/`. Para ampliar escenarios, añadir configuraciones y contratos allí, manteniendo el rechazo por defecto; los escenarios administrativos aún no están implementados. Fuera de los cinco recursos educativos exactos, las fuentes, bibliotecas CDN, enlaces y demás recursos externos se bloquean, por lo que pueden faltar tipografías, mapas o funcionalidades de los cursos y el aspecto puede diferir de producción. Solo se implementan los contratos enumerados: registro, contacto y administración no están simulados. Esta herramienta no valida el backend real, cookies, CORS, autenticación real, integración, seguridad ni fidelidad visual; tampoco reemplaza las pruebas automatizadas o la revisión en varios navegadores. No introducir datos ni credenciales reales.
