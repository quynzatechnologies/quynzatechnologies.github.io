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
const lifecycleKey = "_quynza_course_lifecycle";
const statusLabels = {draft:"Borrador", active:"Activo", archived:"Archivado"};
function courseStatus(data) {
 if (!Object.prototype.hasOwnProperty.call(data || {}, lifecycleKey)) return "active";
 const meta = data[lifecycleKey];
 return meta && typeof meta === "object" && !Array.isArray(meta) && Object.keys(meta).length === 1 && Object.hasOwn(statusLabels, meta.status) ? meta.status : null;
}
function curriculumOnly(data) { const copy = {...data}; delete copy[lifecycleKey]; return copy; }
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

    document.getElementById("course-back").addEventListener("click", () => {
        if (writingCourse) return;
        if (borradorPendiente() && !confirm("Hay cambios pendientes. ¿Descartarlos y volver al listado?")) return;
        ++selectionRevision; currentCourseId = null; currentJsonOriginal = null; courseReady = false;
        document.getElementById("course-editor-view").hidden = true;
        document.getElementById("courses-list-view").hidden = false;
        document.getElementById("new-course").hidden = false;
        document.getElementById("new-course").focus();
    });
    document.getElementById("json-editor").addEventListener("input", renderizarBorrador);
    window.addEventListener("beforeunload", event => { if (borradorPendiente()) { event.preventDefault(); event.returnValue = ""; } });

    document.getElementById("new-course").addEventListener("click", () => { document.getElementById("new-course-form").hidden = false; document.getElementById("course-id-register").focus(); });
    document.getElementById("prepare-course").addEventListener("click", registrarCurso);
    document.getElementById("course-search").addEventListener("input", renderizarCursos);
    document.getElementById("course-filter").addEventListener("change", renderizarCursos);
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
 renderizarCursos();
 status.textContent = "";
}

function renderizarCursos() {
 const tbody = document.querySelector("#tablaCursos tbody"), term = document.getElementById("course-search").value.trim().toLocaleLowerCase(), filter = document.getElementById("course-filter").value;
 tbody.replaceChildren();
 for (const status of ["active", "draft", "archived"]) document.getElementById("courses-" + status).textContent = String(stateCourses.filter(row => courseStatus(row.json_data) === status).length);
 const visible = stateCourses.filter(row => (!filter || courseStatus(row.json_data) === filter) && (row.course_id + " " + inferCourseTitle(row.json_data,row.course_id)).toLocaleLowerCase().includes(term));
 if (!visible.length) { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 4; td.textContent = "No hay cursos para mostrar."; tr.append(td); tbody.append(tr); }
 visible.forEach(row => {
  const status = courseStatus(row.json_data), tr = document.createElement("tr"), name = document.createElement("td"), info = document.createElement("td"), date = document.createElement("td"), actions = document.createElement("td");
  name.textContent = inferCourseTitle(row.json_data,row.course_id) + " - " + row.course_id;
  const count = validarEstructuraCurso(row.json_data).summary.totalNodos;
  const badge = document.createElement("span"); badge.className = "course-badge course-badge--" + (status || "unknown"); badge.textContent = statusLabels[status] || "Estado desconocido"; info.append(badge, document.createTextNode(" · " + count + " nodos curriculares"));
  if (status === "archived") { tr.className = "course-archived"; info.style.fontWeight = "bold"; }
  date.textContent = row.updated_at ? new Date(row.updated_at).toLocaleString("es-CO") : "-";
  const edit = document.createElement("button"); edit.type="button"; edit.className="admin-button admin-button--primary"; edit.textContent="Administrar"; edit.addEventListener("click",()=>seleccionarCurso(row.course_id)); actions.append(edit);
  const options = status === "draft" ? [["publish","Publicar"],["archive","Archivar"]] : status === "active" ? [["archive","Archivar"]] : status === "archived" ? [["restore","Restaurar"]] : [];
  options.forEach(([action,label]) => { const button = document.createElement("button"); button.type="button"; button.className="admin-button course-action--" + action; button.textContent=label; button.addEventListener("click",()=>cambiarEstado(row,action)); actions.append(button); });
  tr.append(name,info,date,actions); tbody.append(tr);
 });
}
async function cambiarEstado(row, action) {
 if (writingCourse || uncertainCourses.has(row.course_id)) return;
 if (currentCourseId === row.course_id && borradorPendiente()) { alert("Guarde o descarte el borrador antes de cambiar el estado."); return; }
 const question = action === "archive" ? "Archivar este curso? Si esta vinculado a productos, sus estudiantes conservaran los derechos, pero no podran iniciar actividades ni registrar progreso mientras este archivado." : action === "publish" ? "Publicar este curso?" : "Restaurar este curso como borrador?";
 if (!confirm(question)) return;
 writingCourse = true;
 let result; try { result = await QuynzaAuthGuard.request(COURSES_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,course_id:row.course_id,expected_updated_at:row.updated_at})}); } catch (_) { result={ok:false,type:"network"}; }
 writingCourse = false; if (!QuynzaAuthGuard.isAuthorized()) return;
 const saved = result.ok && result.status === 200 && result.data?.data?.[0], target = {publish:"active",archive:"archived",restore:"draft"}[action];
 if (!saved || saved.course_id !== row.course_id || courseStatus(saved.json_data) !== target || !saved.updated_at) {
  if (!(result.type === "http" && [400,409].includes(result.status))) uncertainCourses.add(row.course_id);
  document.getElementById("courses-status").textContent = result.data?.code === "COURSE_INTEGRATION_PENDING" ? "Integracion academica pendiente: no se puede publicar." : result.data?.code === "COURSE_RESOURCES_PENDING" ? "Hay rutas academicas sin integrar: no se puede publicar." : "No se confirmo el cambio. Consulte la lista y el curso antes de intentarlo de nuevo.";
  if (currentCourseId === row.course_id) habilitarCurso(false);
  return;
 }
 if (currentCourseId === row.course_id) await seleccionarCurso(row.course_id);
 await cargarCursos();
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
 if (writingCourse) return;
 const preserveDraft = currentCourseId === courseId && uncertainCourses.has(courseId) && borradorPendiente();
 const retainedText = preserveDraft ? document.getElementById("json-editor").value : null;
 if (currentCourseId && borradorPendiente() && !preserveDraft && !confirm("Hay cambios pendientes. ¿Descartarlos para consultar otro curso?")) return;
 if (!courseId) return;
 const revision = ++selectionRevision; requestedCourseId = courseId; habilitarCurso(false);
 if (!validCourseId(courseId)) { document.getElementById("courses-status").textContent = "Identificador de curso inválido."; return; }
 const status = document.getElementById("courses-status"); status.textContent = "Consultando curso...";
 const result = await QuynzaAuthGuard.request(COURSES_ENDPOINT + "?action=get&course_id=" + encodeURIComponent(courseId));
    if (!QuynzaAuthGuard.isAuthorized()) return;
 if (revision !== selectionRevision) return;
 const data = result.ok && result.data?.data;
 if (!result.ok || result.status !== 200 || !data || typeof data !== "object" || Array.isArray(data) || data.course_id !== courseId || !QuynzaCourseData.valid(data.json_data) || !courseStatus(data.json_data) || !Object.prototype.hasOwnProperty.call(data, "updated_at") || !(data.updated_at === null || (typeof data.updated_at === "string" && Number.isFinite(Date.parse(data.updated_at))))) {
  status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " La selección no se confirmó; vuelva a seleccionarla."; return;
 }
 uncertainCourses.delete(courseId); courseMode = "edit";
 currentCourseId = courseId; currentJsonOriginal = data.json_data;
 currentCourseVersion = data.updated_at;
 reviewServerVersion = preserveDraft;
 document.getElementById("server-version").hidden = !preserveDraft;
 document.getElementById("server-version-json").textContent = preserveDraft ? JSON.stringify(data.json_data, null, 2) : "";
 document.getElementById("btn-guardar-json").textContent = "Guardar cambios";
 document.getElementById("curso-seleccionado-label").textContent = "Curso: " + inferCourseTitle(currentJsonOriginal, courseId) + " (" + courseId + ") · " + statusLabels[courseStatus(currentJsonOriginal)];
 document.getElementById("json-editor").value = preserveDraft ? retainedText : JSON.stringify(currentJsonOriginal, null, 2);
 document.getElementById("courses-list-view").hidden = true;
 document.getElementById("course-editor-view").hidden = false;
 document.getElementById("new-course").hidden = true;
 expandedCurriculum.clear(); habilitarCurso(true); renderizarBorrador(); status.textContent = preserveDraft ? "Se conservó el borrador. Revise la versión consultada antes de volver a guardar." : ""; mostrarResultadosValidacion(validarEstructuraCurso(currentJsonOriginal));
}

function borradorPendiente() {
 if (!currentJsonOriginal) return false;
 if (courseMode === "create") return true;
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
 const title = document.getElementById("course-name-register").value.trim();
 const status = document.getElementById("courses-status");
 if (!validCourseId(courseId) || !title) { status.textContent = "Indique un identificador valido y el nombre del curso."; return; }
 const preserve = uncertainCourses.has(courseId) && currentCourseId === courseId && courseMode === "create";
 if (currentCourseId && borradorPendiente() && !preserve && !confirm("Hay cambios pendientes. Descartar los cambios para preparar otro curso?")) return;
 if (uncertainCourses.has(courseId)) {
  const revision = ++selectionRevision; requestedCourseId = courseId; habilitarCurso(false);
  status.textContent = "Consultando el resultado anterior...";
  let result; try { result = await QuynzaAuthGuard.request(COURSES_ENDPOINT + "?action=get&course_id=" + encodeURIComponent(courseId)); } catch (_) { result = {ok:false,type:"network"}; }
  if (!QuynzaAuthGuard.isAuthorized() || revision !== selectionRevision) return;
  if (!(result.type === "http" && result.status === 404 && result.data?.code === "COURSE_NOT_FOUND")) {
   status.textContent = "No se confirmo la ausencia del curso. Se conserva el borrador para revision."; return;
  }
  uncertainCourses.delete(courseId);
 } else { ++selectionRevision; requestedCourseId = courseId; }
 document.getElementById("courses-list-view").hidden = true;
 document.getElementById("course-editor-view").hidden = false;
 document.getElementById("new-course").hidden = true;
 courseMode = "create"; currentCourseId = courseId; currentCourseVersion = null;
 currentJsonOriginal = {id:courseId, titulo:title, estructura:[{id:"inicio",titulo:"Inicio",archivo:"index.html"}]};
 if (!preserve) document.getElementById("json-editor").value = JSON.stringify(currentJsonOriginal,null,2);
 document.getElementById("curso-seleccionado-label").textContent = "Registro nuevo (borrador): " + courseId;
 document.getElementById("btn-guardar-json").textContent = "Registrar curso";
 document.getElementById("server-version").hidden = true; reviewServerVersion = false;
 expandedCurriculum.clear(); habilitarCurso(true); document.getElementById("btn-probar-curso").disabled = true;
 renderizarBorrador(); status.textContent = "Prepare y registre el borrador.";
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
  const valid = result.ok && result.status === expected && Array.isArray(rows) && rows.length === 1 && rows[0]?.course_id === courseId && typeof rows[0].updated_at === "string" && Number.isFinite(Date.parse(rows[0].updated_at)) && jsonIgual(curriculumOnly(rows[0].json_data), curriculumOnly(json)) && courseStatus(rows[0].json_data) === (body.action === "create" ? "draft" : courseStatus(currentJsonOriginal));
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
   currentJsonOriginal = rows[0].json_data; courseMode = "edit";
   currentCourseVersion = rows[0].updated_at;
   reviewServerVersion = false; document.getElementById("server-version").hidden = true;
   document.getElementById("json-editor").value = JSON.stringify(currentJsonOriginal, null, 2);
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
 if (courseMode === "create" && ![parsed?.titulo, parsed?.title, parsed?.curso?.titulo, parsed?.curso?.title].some(value => typeof value === "string" && value.trim())) { alert("El JSON debe incluir el nombre del curso."); return; }
 const validation = validarEstructuraCurso(parsed); mostrarResultadosValidacion(validation);
 if (validation.errors.length) { alert("La estructura del JSON es inválida."); return; }
 const courseId = currentCourseId, revision = selectionRevision;
 const action = courseMode === "create" ? "create" : "save";
 if (reviewServerVersion && !confirm("El curso cambió o el guardado anterior fue incierto. ¿Guardar este borrador sobre la versión consultada?")) return;
 if (!confirm((action === "create" ? "¿Registrar" : "¿Guardar cambios en") + " el curso " + courseId + "?")) return;
 await escribirCurso(COURSES_ENDPOINT, {action, course_id:courseId, json_data:parsed, expected_updated_at:currentCourseVersion}, parsed, courseId, revision);
}

function revertirCambiosJson() {
    if (!currentJsonOriginal || !confirm("¿Descartar los cambios pendientes?")) return;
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
    if (!courseReady || courseMode !== "edit" || !["iot", "logica", "micropython"].includes(currentCourseId) || courseStatus(currentJsonOriginal) !== "active") return;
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
