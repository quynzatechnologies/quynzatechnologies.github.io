/* ============================================================
   courses_admin.js – Administrador de cursos (JSON maestro)
   ============================================================ */

const COURSES_ENDPOINT = "/admin/courses";

let stateCourses = [];
let currentCourseId = null;
let currentJsonOriginal = null;
let currentCourseVersion = null;
let reviewServerVersion = false;
let selectionRevision = 0, courseReady = false, writingCourse = false, requestedCourseId = null;
let courseMode = "edit";
const expandedCurriculum = new Set();
const uncertainCourses = new Set();
const validCourseId = id => typeof id === "string" && /^[a-z0-9][a-z0-9_-]*$/.test(id);

document.addEventListener("DOMContentLoaded", async () => {
    // Verificar sesión admin
    const session = await QuynzaAuthGuard.ready();
    if (!QuynzaAuthGuard.isAuthorized()) return;

// Detectar curso desde el hash de la URL
    const hash = window.location.hash.replace("#", "").trim();

    if (hash === "logica" || hash === "iot" || hash === "micropython") {
        // Simula que el usuario seleccionó un curso
        seleccionarCurso(hash);


    }

    document.getElementById("course-selector").addEventListener("change", event => seleccionarCurso(event.target.value));
    document.getElementById("json-editor").addEventListener("input", renderizarBorrador);
    window.addEventListener("beforeunload", event => { if (borradorPendiente()) { event.preventDefault(); event.returnValue = ""; } });

    // Eventos
    document.getElementById("btn-recargar-cursos").addEventListener("click", cargarCursos);
    document.getElementById("btn-validar-json").addEventListener("click", async () => {
        if (!currentCourseId || !currentJsonOriginal) return;
        await validarDesdeEditor();
    });
    document.getElementById("btn-guardar-json").addEventListener("click", guardarCambiosJson);
    document.getElementById("btn-revertir-json").addEventListener("click", revertirCambiosJson);
    const btnUpload = document.getElementById("btn-upload-json");
    if (btnUpload) {
        btnUpload.addEventListener("click", () => {
            document.getElementById("input-json-file").click();
        });
    }
    document.getElementById("input-json-file").addEventListener("change", handleFileUpload);

    // Botón "Probar curso"
    const btnProbar = document.getElementById("btn-probar-curso");
    if (btnProbar) {
        btnProbar.addEventListener("click", probarCurso);
    }

    cargarCursos();

    // Mostrar nombre de usuario en el dashboard
    const el = document.getElementById("usuario-admin");
    if (!el) return;

    const username = session.user.username;
    if (username) {
        el.textContent = "👤 " + username;
    }
});

/* ============================================================
   Helpers fetch
   ============================================================ */

function courseError(r, escritura = false) {
 if (escritura && (["timeout", "network", "unexpected"].includes(r.type) || r.status === 503)) return "No pudo confirmarse la escritura. Vuelva a consultar el curso antes de operar.";
 if (r.type === "timeout") return "Se agotó el tiempo de espera. Inténtelo nuevamente.";
 if (r.type === "network") return "No se pudo conectar con el servicio.";
 if (r.type === "http") return "El servicio respondió con un error HTTP.";
 return "El servicio devolvió una respuesta inválida.";
}
function habilitarCurso(ready) {
 courseReady = ready;
 for (const id of ["json-editor", "btn-validar-json", "btn-guardar-json", "btn-revertir-json", "btn-upload-json", "btn-probar-curso"]) {
  const el = document.getElementById(id); if (el) el.disabled = !ready;
 }
 const tree = document.getElementById("curriculum-tree");
 if (tree) tree.querySelectorAll("input").forEach(input => { input.disabled = !ready; });
}
async function cargarCursos() {
 const status = document.getElementById("courses-status"); status.textContent = "Cargando cursos...";
 const result = await QuynzaAuthGuard.request(COURSES_ENDPOINT + "?action=list");
    if (!QuynzaAuthGuard.isAuthorized()) return;
 if (!result.ok || result.status !== 200 || !Array.isArray(result.data?.data) || !result.data.data.every(row => row && typeof row === "object" && typeof row.course_id === "string")) {
  status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " Se conserva la lista anterior, si existe."; return;
 }
 stateCourses = result.data.data;
 const selector = document.getElementById("course-selector");
 selector.replaceChildren();
 const placeholder = document.createElement("option"); placeholder.value = ""; placeholder.textContent = "Selecciona un curso"; selector.appendChild(placeholder);
 stateCourses.forEach(row => { const option = document.createElement("option"); option.value = row.course_id; option.textContent = inferCourseTitle(row.json_data, row.course_id); selector.appendChild(option); });
 selector.value = currentCourseId || "";
 const tbody = document.querySelector("#tablaCursos tbody"); tbody.replaceChildren();
 if (!stateCourses.length) { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 3; td.textContent = "No hay cursos registrados."; tr.appendChild(td); tbody.appendChild(tr); }
 stateCourses.forEach(row => {
  const tr = document.createElement("tr");
  [inferCourseTitle(row.json_data, row.course_id), row.updated_at ? new Date(row.updated_at).toLocaleString("es-CO") : "?"].forEach(value => { const td = document.createElement("td"); td.textContent = value; tr.appendChild(td); });
  const td = document.createElement("td"), button = document.createElement("button"); button.className = "btn btn-xs btn-default"; button.textContent = "Ver";
  button.addEventListener("click", () => seleccionarCurso(row.course_id)); td.appendChild(button); tr.appendChild(td); tbody.appendChild(tr);
 });
 status.textContent = "";
}

function inferCourseTitle(json, fallbackId) {
    if (!json || typeof json !== "object") return fallbackId;
    if (json.titulo) return json.titulo;
    if (json.title) return json.title;
    if (json.curso && json.curso.titulo) return json.curso.titulo;
    if (json.curso && json.curso.title) return json.curso.title;
    return fallbackId;
}

/* ============================================================
   2. Seleccionar curso
   ============================================================ */

async function seleccionarCurso(courseId) {
 if (writingCourse) { document.getElementById("course-selector").value = currentCourseId || ""; return; }
 const preserveDraft = currentCourseId === courseId && uncertainCourses.has(courseId) && borradorPendiente();
 const retainedText = preserveDraft ? document.getElementById("json-editor").value : null;
 if (currentCourseId && borradorPendiente() && !preserveDraft && !confirm("Hay cambios pendientes. ¿Descartarlos para consultar otro curso?")) { document.getElementById("course-selector").value = currentCourseId; return; }
 if (!courseId) { document.getElementById("course-selector").value = currentCourseId || ""; return; }
 const revision = ++selectionRevision; requestedCourseId = courseId; habilitarCurso(false);
 if (!validCourseId(courseId)) { document.getElementById("courses-status").textContent = "Identificador de curso inválido."; return; }
 const status = document.getElementById("courses-status"); status.textContent = "Consultando curso...";
 const result = await QuynzaAuthGuard.request(COURSES_ENDPOINT + "?action=get&course_id=" + encodeURIComponent(courseId));
    if (!QuynzaAuthGuard.isAuthorized()) return;
 if (revision !== selectionRevision) return;
 const data = result.ok && result.data?.data;
 if (!result.ok || result.status !== 200 || !data || typeof data !== "object" || Array.isArray(data) || data.course_id !== courseId || !QuynzaCourseData.valid(data.json_data) || !Object.prototype.hasOwnProperty.call(data, "updated_at") || !(data.updated_at === null || (typeof data.updated_at === "string" && Number.isFinite(Date.parse(data.updated_at))))) {
  status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " La selección no se confirmó; vuelva a seleccionarla."; return;
 }
 uncertainCourses.delete(courseId); courseMode = "edit";
 currentCourseId = courseId; currentJsonOriginal = data.json_data;
 currentCourseVersion = data.updated_at;
 reviewServerVersion = preserveDraft;
 document.getElementById("server-version").hidden = !preserveDraft;
 document.getElementById("server-version-json").textContent = preserveDraft ? JSON.stringify(data.json_data, null, 2) : "";
 document.getElementById("btn-guardar-json").textContent = "Guardar cambios";
 document.getElementById("curso-seleccionado-label").textContent = "Curso seleccionado: " + inferCourseTitle(currentJsonOriginal, courseId) + " (" + courseId + ")";
 document.getElementById("json-editor").value = preserveDraft ? retainedText : JSON.stringify(currentJsonOriginal, null, 2);
 document.getElementById("course-selector").value = courseId;
 expandedCurriculum.clear(); habilitarCurso(true); renderizarBorrador(); status.textContent = preserveDraft ? "Se conservó el borrador. Revise la versión consultada antes de volver a guardar." : ""; mostrarResultadosValidacion(validarEstructuraCurso(currentJsonOriginal));
}

function borradorPendiente() {
 if (!currentJsonOriginal) return false;
 try { return !jsonIgual(JSON.parse(document.getElementById("json-editor").value), currentJsonOriginal); }
 catch (_) { return true; }
}

function renderizarBorrador() {
 const editor = document.getElementById("json-editor"), tree = document.getElementById("curriculum-tree");
 const status = document.getElementById("draft-status"), summary = document.getElementById("availability-summary");
 status.textContent = borradorPendiente() ? "Cambios pendientes de guardar." : "Sin cambios pendientes.";
 tree.replaceChildren(); summary.textContent = "";
 let draft;
 try { draft = JSON.parse(editor.value); } catch (_) { tree.textContent = "Corrige el JSON para usar el editor visual."; return; }
 if (!QuynzaCourseData.valid(draft)) { tree.textContent = "Corrige la estructura del JSON para usar el editor visual."; return; }
 let total = 0, enabled = 0;
 function append(nodes, container, parentEnabled) {
  nodes.forEach(node => {
   const effective = parentEnabled && node.enabled !== false;
   if (node.archivo) { total++; if (effective) enabled++; }
   const box = document.createElement(node.items?.length ? "details" : "div");
   if (node.items?.length) { box.open = expandedCurriculum.has(node.id); box.addEventListener("toggle", () => { if (box.open) expandedCurriculum.add(node.id); else expandedCurriculum.delete(node.id); }); }
   const header = document.createElement(node.items?.length ? "summary" : "div");
   const title = document.createElement("strong"); title.textContent = node.titulo;
   const file = document.createElement("span"); file.textContent = " · " + node.archivo;
   const label = document.createElement("label"), toggle = document.createElement("input");
   toggle.type = "checkbox"; toggle.checked = node.enabled !== false; toggle.disabled = !courseReady;
   toggle.dataset.nodeId = node.id;
   toggle.setAttribute("aria-label", "Habilitación propia de " + node.titulo);
   label.append(toggle, document.createTextNode(" Habilitada individualmente"));
   const hint = document.createElement("span"); hint.textContent = effective ? " · Disponible" : (node.enabled === false ? " · Deshabilitada individualmente" : " · Deshabilitada por un módulo superior");
   toggle.addEventListener("click", event => event.stopPropagation());
   toggle.addEventListener("change", () => { node.enabled = toggle.checked; editor.value = JSON.stringify(draft, null, 2); renderizarBorrador(); const replacement = [...tree.querySelectorAll("input")].find(input => input.dataset.nodeId === node.id); if (replacement) replacement.focus(); });
   header.append(title, file, label, hint); box.appendChild(header);
   if (node.items?.length) { const children = document.createElement("div"); children.className = "curriculum-children"; append(node.items, children, effective); box.appendChild(children); }
   container.appendChild(box);
  });
 }
 append(draft.estructura, tree, true);
 summary.textContent = `${total} lecciones · ${enabled} habilitadas · ${total - enabled} deshabilitadas`;
}

/* ============================================================
   3. Validación estructural + archivos reales
   ============================================================ */

async function registrarCurso() {
 const courseId = document.getElementById("course-id-register").value.trim();
 const revision = ++selectionRevision; requestedCourseId = courseId; habilitarCurso(false);
 const status = document.getElementById("courses-status");
 if (!validCourseId(courseId)) { status.textContent = "Identificador invalido."; return; }
 status.textContent = "Consultando curso...";
 let result;
 try { result = await QuynzaAuthGuard.request(COURSES_ENDPOINT + "?action=get&course_id=" + encodeURIComponent(courseId)); }
 catch (_) { result = {ok:false, type:"network"}; }
 if (!QuynzaAuthGuard.isAuthorized() || revision !== selectionRevision) return;
 if (result.ok && result.status === 200 && result.data?.data?.course_id === courseId && QuynzaCourseData.valid(result.data.data.json_data)) {
  status.textContent = "El curso ya existe. Selecciónelo en la lista para editarlo."; return;
 }
 if (!result.ok && result.type === "http" && result.status === 404 && result.data?.code === "COURSE_NOT_FOUND") {
  const preserve = uncertainCourses.has(courseId) && currentCourseId === courseId && courseMode === "create";
  uncertainCourses.delete(courseId); courseMode = "create"; currentCourseId = courseId;
  currentJsonOriginal = {estructura: [{id:"inicio", titulo:"Inicio", archivo:"index.html"}]};
  if (!preserve) document.getElementById("json-editor").value = JSON.stringify(currentJsonOriginal, null, 2);
  document.getElementById("curso-seleccionado-label").textContent = "Registro nuevo (borrador): " + courseId;
  document.getElementById("btn-guardar-json").textContent = "Registrar curso";
  habilitarCurso(true); document.getElementById("btn-probar-curso").disabled = true;
  status.textContent = "Ausencia confirmada. Prepare y registre el borrador."; return;
 }
 status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " No se habilitó la creación.";
}

async function validarDesdeEditor() {
    const editor = document.getElementById("json-editor");
    let parsed;

    try {
        parsed = JSON.parse(editor.value);
    } catch (e) {
        mostrarResultadosValidacion({
            errors: [`JSON inválido: ${e.message}`],
            warnings: [],
            summary: null
        });
        return;
    }

    await ejecutarValidacion(parsed);
}

async function ejecutarValidacion(json) {
    const revision = selectionRevision;
    const estructural = validarEstructuraCurso(json);
    let archivos = { errors: [], warnings: [], summary: null };

    if (currentCourseId) {
        archivos = await validarArchivosCurso(currentCourseId, json);
    }

    const merged = {
        errors: [...(estructural.errors || []), ...(archivos.errors || [])],
        warnings: [...(estructural.warnings || []), ...(archivos.warnings || [])],
        summary: {
            ...(estructural.summary || {}),
            ...(archivos.summary || {})
        }
    };

    if (revision === selectionRevision) mostrarResultadosValidacion(merged);
}

function validarEstructuraCurso(json) {
    const errors = [], warnings = [];
    if (!QuynzaCourseData.valid(json)) errors.push("Estructura inválida: revise inicio, IDs únicos, títulos, archivos HTML relativos e items.");
    const ids = new Set(); let nodes = 0, lessons = 0;
    const stack = Array.isArray(json?.estructura) ? [...json.estructura] : [];
    while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== "object" || Array.isArray(node)) continue;
        nodes++; if (typeof node.id === "string") ids.add(node.id);
        if (typeof node.archivo === "string") lessons++;
        if (Array.isArray(node.items)) stack.push(...node.items);
    }
    return {errors, warnings, summary:{totalNodos:nodes, totalIds:nodes, idsUnicos:ids.size, leccionesDetectadas:lessons}};
}

async function validarArchivosCurso(courseId, json) {
    const errors = [];
    const warnings = [];
    const archivos = new Set();

    if (!validCourseId(courseId) || !QuynzaCourseData.valid(json)) {
        return {errors:["Estructura o identificador inválido; no se comprobaron archivos."], warnings, summary:null};
    }
    const stack = [...json.estructura];
    while (stack.length) { const node = stack.pop(); archivos.add(node.archivo); if (node.items) stack.push(...node.items); }
    const totalArchivos = archivos.size;
    const basePath = "/products/curso_" + courseId + "/contenido/";
    let okCount = 0;
    let missingCount = 0;

    // 3) Validar cada archivo mediante fetch HEAD o GET
    for (const archivo of archivos) {
        const ruta = archivo.replace(/^\/+/, "");  // quitar "/" inicial
        const fullUrl = basePath + ruta;

        try {
            const resp = await fetch(fullUrl, { method: "GET" });

            if (resp.ok) {
                okCount++;
            } else {
                missingCount++;
                warnings.push(resp.status === 404 ? `Archivo no encontrado (404): ${fullUrl}` : `Archivo temporalmente inaccesible (${resp.status}): ${fullUrl}`);
            }
        } catch (e) {
            missingCount++;
            warnings.push(`Archivo temporalmente inaccesible: ${fullUrl}`);
        }
    }

    return {
        errors,
        warnings,
        summary: {
            archivosTotales: totalArchivos,
            archivosOk: okCount,
            archivosFaltantes: missingCount
        }
    };
}

function mostrarResultadosValidacion({ errors, warnings, summary }) {
    const cont = document.getElementById("validation-results");
    const summaryList = document.getElementById("course-summary");

    cont.style.display = "block";
    cont.innerHTML = "";

    const errs = Array.isArray(errors) ? errors : [];
    const warns = Array.isArray(warnings) ? warnings : [];

    const h = document.createElement("h4");
    h.textContent = "Resultados de validación";
    cont.appendChild(h);

    if (errs.length === 0 && warns.length === 0) {
        const p = document.createElement("p");
        p.textContent = "Sin errores ni advertencias.";
        cont.appendChild(p);
    }

    if (errs.length > 0) {
        const hErr = document.createElement("h5");
        hErr.textContent = "Errores:";
        cont.appendChild(hErr);

        const ul = document.createElement("ul");
        errs.forEach(e => {
            const li = document.createElement("li");
            li.style.color = "#b30000";
            li.textContent = e;
            ul.appendChild(li);
        });
        cont.appendChild(ul);
    }

    if (warns.length > 0) {
        const hWarn = document.createElement("h5");
        hWarn.textContent = "Advertencias:";
        cont.appendChild(hWarn);

        const ul = document.createElement("ul");
        warns.forEach(w => {
            const li = document.createElement("li");
            li.style.color = "#8a6d3b";
            li.textContent = w;
            ul.appendChild(li);
        });
        cont.appendChild(ul);
    }

    // Resumen
    summaryList.innerHTML = "";
    if (summary) {
        const lines = [];

        if (summary.totalNodos != null) {
            lines.push(`<li><strong>Total de nodos recorridos:</strong> ${summary.totalNodos}</li>`);
        }
        if (summary.totalIds != null) {
            lines.push(`<li><strong>Total de IDs encontrados:</strong> ${summary.totalIds}</li>`);
        }
        if (summary.idsUnicos != null) {
            lines.push(`<li><strong>IDs únicos (aprox.):</strong> ${summary.idsUnicos}</li>`);
        }
        if (summary.leccionesDetectadas != null) {
            lines.push(`<li><strong>Lecciones detectadas (heurística):</strong> ${summary.leccionesDetectadas}</li>`);
        }
        if (summary.archivosTotales != null) {
            lines.push(`<li><strong>Archivos content.html en JSON:</strong> ${summary.archivosTotales}</li>`);
        }
        if (summary.archivosOk != null) {
            lines.push(`<li><strong>Archivos encontrados OK:</strong> ${summary.archivosOk}</li>`);
        }
        if (summary.archivosFaltantes != null) {
            lines.push(`<li><strong>Archivos faltantes o con error:</strong> ${summary.archivosFaltantes}</li>`);
        }

        summaryList.innerHTML = lines.join("");
    }
}

/* ============================================================
   4. Guardar / revertir
   ============================================================ */

function jsonIgual(a, b) {
 if (a === b) return true;
 if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
 const ak = Object.keys(a), bk = Object.keys(b);
 return ak.length === bk.length && ak.every(k => Object.prototype.hasOwnProperty.call(b, k) && jsonIgual(a[k], b[k]));
}
async function escribirCurso(path, body, json, courseId, revision) {
 if (writingCourse || !courseReady || revision !== selectionRevision || uncertainCourses.has(courseId)) return;
 if (!validarEstructuraCurso(json).errors.length) {
  writingCourse = true; habilitarCurso(false);
  let result;
  try { result = await QuynzaAuthGuard.request(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)}); }
  catch (_) { result = {ok:false, type:"network"}; }
  writingCourse = false;
  if (!QuynzaAuthGuard.isAuthorized()) return;
  const rows = result.data?.data, expected = body.action === "create" ? 201 : 200;
  const valid = result.ok && result.status === expected && Array.isArray(rows) && rows.length === 1 && rows[0]?.course_id === courseId && typeof rows[0].updated_at === "string" && Number.isFinite(Date.parse(rows[0].updated_at)) && jsonIgual(rows[0].json_data, json);
  if (!valid) {
   const conflict = body.action === "create" && result.status === 409 && result.data?.code === "COURSE_ALREADY_EXISTS";
   const definite = result.type === "http" && (result.status === 400 || (result.status === 404 && result.data?.code === "COURSE_NOT_FOUND") || conflict);
   if (!definite) uncertainCourses.add(courseId);
   const message = result.status === 409 && result.data?.code === "COURSE_CONFLICT" ? "El curso cambió desde su consulta. Se conserva el borrador; vuelva a consultar y revise la versión actual." : conflict ? "El curso ya existe. Se conserva el borrador." : definite ? "El servicio rechazó la operación (HTTP " + result.status + ")." : "No pudo confirmarse la escritura. Vuelva a consultar el curso antes de operar.";
   alert(message);
   if (revision === selectionRevision) { document.getElementById("courses-status").textContent = message; if (definite) { habilitarCurso(true); if (courseMode === "create") document.getElementById("btn-probar-curso").disabled = true; } }
   else if (!definite && requestedCourseId === courseId) { ++selectionRevision; habilitarCurso(false); document.getElementById("courses-status").textContent = message; }
   return;
  }
  if (revision === selectionRevision) {
   currentJsonOriginal = json; courseMode = "edit";
   currentCourseVersion = rows[0].updated_at;
   reviewServerVersion = false; document.getElementById("server-version").hidden = true;
   document.getElementById("json-editor").value = JSON.stringify(json, null, 2);
   document.getElementById("curso-seleccionado-label").textContent = "Curso seleccionado: " + inferCourseTitle(json, courseId) + " (" + courseId + ")";
   document.getElementById("btn-guardar-json").textContent = "Guardar cambios";
   habilitarCurso(true); renderizarBorrador(); document.getElementById("courses-status").textContent = "Escritura confirmada.";
  } else if (requestedCourseId === courseId) {
   uncertainCourses.add(courseId); ++selectionRevision; habilitarCurso(false);
   document.getElementById("courses-status").textContent = "El curso puede haber cambiado. Vuelva a consultarlo.";
  }
  alert("Escritura confirmada."); cargarCursos(); return;
 }
 mostrarResultadosValidacion(validarEstructuraCurso(json)); alert("La estructura del JSON es inválida.");
}
async function guardarCambiosJson() {
 if (!currentCourseId || !courseReady || writingCourse) return;
 let parsed; try { parsed = JSON.parse(document.getElementById("json-editor").value); } catch (e) { alert("El JSON no es válido: " + e.message); return; }
 const validation = validarEstructuraCurso(parsed); mostrarResultadosValidacion(validation);
 if (validation.errors.length) { alert("La estructura del JSON es inválida."); return; }
 const courseId = currentCourseId, revision = selectionRevision;
 const action = courseMode === "create" ? "create" : "save";
 if (reviewServerVersion && !confirm("El curso cambió o el guardado anterior fue incierto. ¿Guardar este borrador sobre la versión consultada?")) return;
 if (!confirm((action === "create" ? "¿Registrar" : "¿Guardar cambios en") + " el curso " + courseId + "?")) return;
 await escribirCurso(COURSES_ENDPOINT, {action, course_id:courseId, json_data:parsed, expected_updated_at:currentCourseVersion}, parsed, courseId, revision);
}

function revertirCambiosJson() {
    if (!currentJsonOriginal) return;
    const editor = document.getElementById("json-editor");
    editor.value = JSON.stringify(currentJsonOriginal, null, 2);
    reviewServerVersion = false; document.getElementById("server-version").hidden = true;
    renderizarBorrador();
    ejecutarValidacion(currentJsonOriginal);
}

/* ============================================================
   5. Probar curso (abrir SPA)
   ============================================================ */

function probarCurso() {
    if (!courseReady || courseMode !== "edit" || !validCourseId(currentCourseId)) return;
    const url = `/products/curso_${currentCourseId}/contenido/index.html`;
    window.open(url, "_blank");
}


async function handleFileUpload(evt) {
 const file = evt.target.files[0]; if (!file || !courseReady || writingCourse) return;
 const courseId = currentCourseId, revision = selectionRevision; let json;
 try { json = JSON.parse(await file.text()); } catch (_) { alert("El archivo JSON no es válido."); return; }
 if (revision !== selectionRevision || !courseReady || writingCourse) return;
 const validation = validarEstructuraCurso(json); mostrarResultadosValidacion(validation);
 if (validation.errors.length) { alert("La estructura del JSON es inválida."); return; }
 if (borradorPendiente() && !confirm("¿Reemplazar el borrador pendiente con el archivo JSON?")) { evt.target.value = ""; return; }
 document.getElementById("json-editor").value = JSON.stringify(json, null, 2);
 renderizarBorrador();
 evt.target.value = "";
}
