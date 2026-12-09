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

El comando descarga jQuery 3.7.1, Ace 1.23.4, Skulpt y su biblioteca estándar 1.2.0, más los módulos de Ace para Python y el tema Chrome. Verifica jQuery y los tres archivos educativos principales con los SRI del HTML y los módulos con los SRI publicados por la API oficial de cdnjs para Ace 1.23.4. Quienes ya prepararon la caché deben volver a ejecutar el comando para incorporar jQuery. Node mantiene la validación TLS; un error de descarga o de integridad detiene la preparación. `preview/resources.cjs` fija las URL y los SRI principales; la caché ignorada `preview/resource-cache/` guarda los bytes y `integrity.json` con los SRI verificados, que se vuelven a comprobar antes de iniciar. Los SRI adicionales todavía se consultan por HTTPS en cada preparación: no se localizaron huellas oficiales verificables para fijarlas en el manifiesto sin consultar la respuesta real. Conservar y comparar `integrity.json` entre instalaciones permite identificar variaciones del proveedor. Si se fijan en `preview/resources.cjs` después de verificar su procedencia, el preparador deja de consultar los metadatos. Si faltan archivos o no coinciden, revisar el error; el arranque nunca descarga recursos automáticamente. Una discrepancia con el SRI del HTML no se debe eludir.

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

El escenario predeterminado es `micropython-iot` y el puerto predeterminado es 5500; también se acepta un puerto numérico como `bash scripts/run_local.sh 5501`. Los escenarios se enumeran más abajo. Se abre Chromium visible en el portal académico; cerrar el navegador o usar Ctrl+C para finalizar. El perfil temporal es independiente y se descarta al cerrar. El servidor escucha solo en `127.0.0.1` y sirve exclusivamente `src/frontend/`. Si el puerto está ocupado, elegir otro con `--port`. No abrir esa URL en un navegador externo al lanzador: la interceptación y el indicador pertenecen al contexto de Playwright.

Para páginas públicas también está disponible `bash scripts/run_local.sh --static --port 5501` (Python 3). Abrir la URL indicada y detener el servidor con Ctrl+C. Este modo no ofrece simulación ni aislamiento de red y no abre el navegador. El modo simulado falla de forma explícita si faltan dependencias o falla el lanzador; no cambia automáticamente al modo estático.

## Funcionamiento y límites

El lanzador intercepta las solicitudes del contexto antes de la red. Permite los recursos HTTP de su servidor local y responde exclusivamente desde memoria a las seis URL exactas de la caché verificada; no autoriza los dominios CDN en general. Responde a las rutas académicas conocidas de `https://api.quynza.co` con las fixtures y bloquea las demás. Los WebSockets se cierran, los service workers se bloquean y un proxy local que rechaza conexiones añade una barrera al tráfico de Chromium. El rótulo se inyecta en cada página, sin cambiar archivos publicados. No se reemplazan el cliente API, `QuynzaSession` ni las guardas de la aplicación.

Las fixtures representan registro, sesión, ingreso y cierre, lectura del currículo y lectura y escritura de progreso por identidad. La sesión simulada ya está activa salvo en `sin-sesion` y sesión expirada; backend indisponible simula fallos de red en todas las rutas de backend reconocidas. La expiración inicial se representa con HTTP 401; tras el ingreso comienza una sesión ficticia válida durante ocho horas. En progreso parcial hay lecciones iniciales completadas en Lógica y MicroPython, e IoT sin comenzar. El progreso remoto simulado se mantiene en memoria y se pierde al cerrar el lanzador; el almacenamiento local del navegador también se descarta con su perfil temporal. Los currículos proceden de los JSON locales de los tres cursos.

Las respuestas simuladas y datos ficticios están en `preview/fixtures/`. Para ampliar escenarios, añadir configuraciones y contratos allí, manteniendo el rechazo por defecto. Fuera de las seis URL exactas, las fuentes, bibliotecas CDN, enlaces y demás recursos externos se bloquean, por lo que pueden faltar tipografías, estilos, mapas o funcionalidades de los cursos y el aspecto puede diferir de producción. Contacto no está simulado. Esta herramienta no valida el backend real, cookies, CORS, autenticación real, integración, seguridad ni fidelidad visual; tampoco reemplaza las pruebas automatizadas o la revisión en varios navegadores. No introducir datos ni credenciales reales.

## Administración local ficticia

Con las dependencias y la caché ya preparadas según las instrucciones anteriores, ejecutar desde la raíz:

```bash
bash scripts/run_local.sh --scenario admin-local
```

El lanzador abre el ingreso administrativo sin sesión. Usar **`admin-demo` / `admin-local`**, credenciales exclusivamente ficticias. El escenario conserva por separado la sesión de estudiante, inicialmente ausente. Permite probar el ingreso, cierre, listado y edición local de estructuras de cursos, lectura y eliminación de mensajes ficticios y la página de analítica con agregados académicos ficticios. Todo cambio vive en memoria y se descarta al cerrar el lanzador. Los cursos parten de los JSON locales; abrir un curso sigue requiriendo una sesión de estudiante.

El escenario no representa datos reales ni implementa Códigos. La analítica usa barras HTML y tablas sin dependencia de Chart.js; Bootstrap y otras bibliotecas externas fuera de la caché verificada se bloquean. El bloqueo por defecto, el proxy de rechazo y la interceptación siguen activos; no abrir la URL en otro navegador ni usar el modo `--static` para esta revisión.

## Credenciales y códigos de activación ficticios

Estas credenciales y códigos son exclusivamente ficticios y **ninguno es válido en producción**. La cuenta predeterminada usa `estudiante-demo` / `demo-local`; en `sin-sesion` tiene derechos sobre MicroPython e IoT.

| Producto | Cursos incluidos y selecciones compatibles | Código ficticio |
| --- | --- | --- |
| QLT-010 | Lógica Digital | `QZDEMA2345` |
| QMT-020 | MicroPython e IoT | `QZDEMB2345` |
| QMT-020 | MicroPython e IoT | `QZDEMC2345` |

Ejemplo de cuenta nueva: usuario `alumno-local` y contraseña `clave-local-123`. Utilizar nombres distintos para cada código. El código admite hasta 256 bytes UTF-8, el usuario hasta 128 y la contraseña entre 8 y 72; los tres deben contener texto tras `trim()` y no incluir controles U+0000–U+001F ni U+007F. La comprobación no modifica los valores.

1. Preparar la caché verificada como se indica arriba e iniciar `bash scripts/run_local.sh --scenario sin-sesion` desde la raíz.
2. En `/portal-academico/`, seleccionar «Crear una cuenta», elegir un curso compatible e introducir un código de la tabla, el usuario ficticio y la contraseña dos veces. Para cualquiera de los dos códigos QMT-020 se puede seleccionar MicroPython o IoT. El código de activación es distinto del identificador del equipo.
3. Tras la confirmación, iniciar sesión en el portal con esa cuenta y volver a introducir la contraseña. El registro no inicia sesión; la cuenta recibe todos los cursos del producto: QMT-020 habilita MicroPython e IoT y QLT-010 solo Lógica Digital. Entrar a los cursos habilitados, modificar progreso y cerrar sesión desde el aula o el portal. Los formularios individuales se retiraron definitivamente; sus direcciones históricas solo redirigen al portal y ofrecen un enlace de respaldo.
4. Volver a ingresar con la cuenta creada y comprobar su progreso; cerrar sesión e ingresar con `estudiante-demo` para comprobar el aislamiento.

Cada código se consume una sola vez por ejecución, tras un registro exitoso o una activación que conceda algún curso. Ambas operaciones comparten la reserva; una validación rechazada o una activación sin derechos nuevos no consume el código. Un 503 incierto puede corresponder a una concesión que sí lo consumió. Los dos códigos QMT-020 son independientes. Cerrar el navegador del simulador o detenerlo con Ctrl+C y volver a ejecutar el comando restablece cuentas, códigos, sesiones y progreso ficticios.

## Activación adicional simulada

`POST /api/register?action=activate` recibe exclusivamente `{"code":"QZDEMB2345"}` y requiere la sesión académica simulada activa. Incorpora a esa cuenta solo los cursos que le faltan y conserva identidad, contraseña, sesión y progreso. La siguiente consulta de sesión refleja los derechos actualizados. Un código inválido o consumido responde 400 con `INVALID_ACTIVATION_CODE`; un cuerpo o acción malformados devuelven 400 genérico, una sesión inválida 401 y la falta de derechos nuevos 409 con `NO_NEW_ACCESS`. Los códigos no se transforman: admiten hasta 256 bytes UTF-8, contienen texto y no admiten controles U+0000–U+001F ni U+007F.

| Escenario | Estado inicial o resultado |
| --- | --- |
| `logica` | Lógica; `QZDEMB2345` concede MicroPython e IoT. |
| `micropython-iot` | MicroPython e IoT; `QZDEMA2345` concede Lógica. |
| `tres-cursos` | Los tres cursos; cualquier código correspondiente devuelve `NO_NEW_ACCESS` sin consumirse. |
| `sin-cursos` | Ningún curso; un código concede todos los cursos de su producto. |
| `sin-sesion` | Sin sesión; activación devuelve 401 hasta iniciar sesión. |
| `progreso-parcial` | Tres cursos, con progreso en Lógica y MicroPython. |
| `sesion-expirada` | Sesión inicial inválida; se puede volver a ingresar. |
| `backend-indisponible` | Fallo de red simulado para las rutas del backend. |
| `activacion-limite` | Lógica; activación válida responde 429 y `Retry-After: 60`, sin cambios. |
| `activacion-incierta-con-derechos` | Lógica; una activación que añadiría cursos los concede y consume el código, pero responde 503 `ACTIVATION_UNCONFIRMED`. |
| `activacion-incierta-sin-cambios` | Lógica; la misma activación responde 503 `ACTIVATION_UNCONFIRMED` sin modificar derechos ni consumir el código. |

Los tres escenarios de error solo alteran la activación; las consultas de sesión, cursos y progreso siguen disponibles. Para una revisión manual posterior, preparar caché y dependencias e iniciar, por ejemplo, `bash scripts/run_local.sh --scenario logica`. En el dashboard abrir «Activar cursos», introducir `QZDEMB2345` y comprobar que aparecen MicroPython e IoT y se conserva el progreso de Lógica. Repetir con los escenarios de la tabla y los códigos ficticios apropiados, incluyendo cero cursos, todos los cursos y sesión ausente. Verificar cancelación, teclado y vistas móviles.

En `activacion-limite`, comprobar el mensaje y la espera indicada por el simulador. En los dos escenarios inciertos comprobar respectivamente la actualización de derechos o la ausencia de cambios, sin afirmaciones sobre el consumo ni reintentos automáticos. Si falla la comprobación posterior de sesión, debe ocultarse el contenido protegido y ofrecerse una comprobación de solo lectura.

El backend actual envía `Retry-After` pero no lo expone explícitamente en CORS; cuando el navegador no permita leerlo, el portal no inventa un intervalo. La simulación no acredita la correcta aplicación de la migración ni el funcionamiento del backend productivo. No introducir credenciales ni códigos reales en el simulador.

### Mensajes GEN-04.B

`admin-local` ofrece mensajes ficticios leídos y sin leer, contenido corto y largo, líneas múltiples, caracteres especiales y cadenas con apariencia de HTML. La consulta, el marcado y la eliminación se simulan únicamente en memoria; al cerrar el lanzador se descartan todos los cambios. El escenario no demuestra que la respuesta del backend real sea completa ni sustituye su validación.
# GEN-04.C

El escenario `disponibilidad-curricular` modifica exclusivamente estructuras ficticias en memoria: deshabilita `inicio` y un módulo, conserva un hijo individualmente habilitado y conserva progreso histórico. Los cambios se pierden al reiniciar. El escenario administrativo usa versiones simuladas y valida el currículo antes de guardarlo.

`admin-curriculo` ofrece ese árbol en el editor; `admin-curriculo-error-lectura`, `admin-curriculo-error-guardado` y `curriculo-error-lectura` simulan fallos aislados de las operaciones indicadas.

GEN-04.D.R2 reutiliza esas estructuras y versiones en memoria sin cambiar el contrato del simulador. En `admin-local`, abrir un curso, probar búsqueda y expansión, editar y aplicar un nodo, agregar y ordenar hermanos, y comprobar que deshabilitar un padre conserva el estado propio de sus hijos. Revisar importación, descarte y guardado explícito; un conflicto puede reproducirse guardando una versión anterior en otra sesión simulada. Los cambios no persisten al reiniciar el lanzador.

### Analítica GEN-04.F

Con la preparación local ya instalada, iniciar `bash scripts/run_local.sh --scenario admin-local`, ingresar con las credenciales ficticias indicadas y abrir Analítica. Los agregados comparten las cuentas, derechos y progreso ficticios del listado de Estudiantes. Cambiar curso y periodo, actualizar, buscar y ordenar lecciones y alternar módulos; las cifras no proceden de datos productivos.

Para revisar el error certificado, iniciar `bash scripts/run_local.sh --scenario admin-analitica-error`; devuelve `503 ACADEMIC_ANALYTICS_UNAVAILABLE` solo en la consulta académica. El aislamiento de red y de sesiones es el mismo de `admin-local`. El simulador representa el contrato, no acredita consultas, permisos ni consistencia del backend; las lecturas paginadas reales no son una instantánea transaccional única.

## Estudiantes simulados

En `admin-local`, abrir Estudiantes tras ingresar como `admin-demo` / `admin-local`. Hay cuentas ficticias con varios cursos y avance parcial, curso completado, curso sin iniciar, sin cursos, deshabilitada y derecho sobre un curso archivado. Buscar, filtrar, actualizar, abrir un perfil y confirmar la deshabilitación o rehabilitación. Los cambios son efímeros y se comparten con las sesiones académicas: las cuentas usan la contraseña ficticia `demo-local`; para `estudiante-demo`, deshabilitar revoca la sesión y rehabilitar exige iniciar sesión otra vez. Los derechos y el progreso se conservan. Cerrar y reiniciar el lanzador restablece el estado. La simulación no valida la atomicidad PostgreSQL ni sustituye las pruebas aisladas de concurrencia.

## GEN-04.H — simulación de códigos

Con `bash scripts/run_local.sh --scenario admin-local`, ingresar como `admin-demo` / `admin-local` y abrir **Códigos**. Verificar indicadores, filtros por equipo, producto y estado, fechas opcionales, paginación y actualización. Crear un código asignado y confirmar; repetir el equipo o código para observar conflictos. Crear otro con generación automática y copiarlo desde la confirmación. Registrar una cuenta académica con uno de los códigos y después iniciar sesión y activar el otro: el listado debe reflejar el consumo y los cursos concedidos deben conservarse. Los códigos y derechos comparten estado en memoria y se pierden al cerrar el lanzador. No usar códigos reales. La simulación no acredita las transacciones, permisos ni concurrencia PostgreSQL.

### GEN-04.H.R1 — fechas

En admin-local use «Editar fechas» sobre códigos disponibles y utilizados; pruebe asignar y retirar venta, corregir o restaurar utilización con motivo y comprobar la fecha original. Los cambios son solo en memoria y comparten estado con registro y activación. Para simular respuesta incierta use el escenario admin-codigos-error y para conflicto admin-codigos-conflicto; ambos conservan el aislamiento local. También se puede provocar un conflicto con una versión anterior mediante el contrato del simulador. Ninguno valida transacciones ni permisos de PostgreSQL.
