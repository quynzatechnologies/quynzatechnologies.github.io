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
let selectedCurriculumId = null;
let contextForm = null, contextDirty = false, replayingClick = false, lastCurriculumSearch = "";
function clearContextForm() { contextDirty = false; contextForm = null; document.getElementById("json-editor").readOnly = false; }
function courseNotice(message) { document.getElementById("courses-status").textContent = message; }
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

    document.getElementById("course-back").addEventListener("click", async () => {
        if (writingCourse) return;
        if (borradorPendiente() && !await window.adminConfirm("Hay cambios pendientes. ¿Descartarlos y volver al catálogo?", "Descartar borrador", "Descartar")) return;
        ++selectionRevision; currentCourseId = null; currentJsonOriginal = null; courseReady = false;
        document.getElementById("course-editor-view").hidden = true;
        document.getElementById("courses-list-view").hidden = false;
        document.getElementById("new-course").hidden = false;
        document.getElementById("new-course").focus();
    });
    document.addEventListener("click", async event => {
        const target = event.target.closest("button");
        if (!contextDirty || replayingClick || !target || contextForm?.contains(target) || target.closest("#admin-confirm")) return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (!await window.adminConfirm("Hay cambios en el formulario que aún no se han aplicado al borrador. ¿Descartarlos?", "Cambios sin aplicar", "Descartar")) return;
        clearContextForm(); replayingClick = true; target.click(); replayingClick = false;
    }, true);
    document.getElementById("json-editor").addEventListener("input", renderizarBorrador);
    document.getElementById("curriculum-search").addEventListener("input", async event => {
        if (contextDirty && !await window.adminConfirm("Hay cambios en el formulario que aún no se han aplicado al borrador. ¿Descartarlos?", "Cambios sin aplicar", "Descartar")) { event.target.value = lastCurriculumSearch; return; }
        clearContextForm(); lastCurriculumSearch = event.target.value; renderizarBorrador();
    });
    document.getElementById("curriculum-expand").addEventListener("click", () => expandirCurriculo(true));
    document.getElementById("curriculum-collapse").addEventListener("click", () => expandirCurriculo(false));
    document.getElementById("curriculum-add-root").addEventListener("click", () => formularioNuevo(null));
    document.getElementById("course-reload-version").addEventListener("click", () => { if (courseMode === "create") registrarCurso(); else seleccionarCurso(currentCourseId); });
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
 if (tree) tree.querySelectorAll("button").forEach(input => { input.disabled = !ready; });
 const detail = document.getElementById("curriculum-detail");
 if (detail) detail.querySelectorAll("input, button").forEach(input => { input.disabled = !ready; });
 for (const id of ["curriculum-add-root", "curriculum-expand", "curriculum-collapse"]) document.getElementById(id).disabled = !ready;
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
 if (currentCourseId === row.course_id && borradorPendiente()) { courseNotice("Guarde o descarte el borrador antes de cambiar el estado."); return; }
 const question = action === "archive" ? "Archivar este curso? Si esta vinculado a productos, sus estudiantes conservaran los derechos, pero no podran iniciar actividades ni registrar progreso mientras este archivado." : action === "publish" ? "Publicar este curso?" : "Restaurar este curso como borrador?";
 if (!await window.adminConfirm(question, "Cambiar estado del curso")) return;
 if (writingCourse || uncertainCourses.has(row.course_id) || !QuynzaAuthGuard.isAuthorized()) return;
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
 if (currentCourseId && borradorPendiente() && !preserveDraft && !await window.adminConfirm("Hay cambios pendientes. ¿Descartarlos para consultar otro curso?", "Descartar borrador", "Descartar")) return;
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
 document.getElementById("course-reload-version").hidden = true;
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
 if (!preserveDraft) { expandedCurriculum.clear(); selectedCurriculumId = null; lastCurriculumSearch = ""; document.getElementById("curriculum-search").value = ""; } habilitarCurso(true); renderizarBorrador(); status.textContent = preserveDraft ? "Se conservó el borrador. Revise la versión consultada antes de volver a guardar." : ""; mostrarResultadosValidacion(validarEstructuraCurso(currentJsonOriginal));
}

function borradorPendiente() {
 if (!currentJsonOriginal) return false;
 if (contextDirty) return true;
 if (courseMode === "create") return true;
 try { return !jsonIgual(JSON.parse(document.getElementById("json-editor").value), currentJsonOriginal); }
 catch (_) { return true; }
}

function renderizarBorrador() {
 const editor = document.getElementById("json-editor"), tree = document.getElementById("curriculum-tree");
 const status = document.getElementById("draft-status"), summary = document.getElementById("availability-summary");
 status.textContent = borradorPendiente() ? "Cambios pendientes de guardar." : "Sin cambios pendientes.";
 status.classList.toggle("draft-pending", borradorPendiente());
 tree.replaceChildren(); summary.textContent = "";
 const detail = document.getElementById("curriculum-detail"); detail.replaceChildren();
 let draft;
 try { draft = JSON.parse(editor.value); } catch (_) { tree.textContent = "Corrija el JSON para usar el editor visual."; detail.textContent = "El borrador se conserva en el editor JSON."; return; }
 if (!QuynzaCourseData.valid(draft)) { tree.textContent = "Corrija la estructura del JSON para usar el editor visual."; detail.textContent = "El borrador se conserva en el editor JSON."; return; }
 const term = document.getElementById("curriculum-search").value.trim().toLocaleLowerCase();
 let total = 0, available = 0, selected = null;
 function matches(node) { return (node.titulo + " " + node.id).toLocaleLowerCase().includes(term) || (node.items || []).some(matches); }
 function append(nodes, container, parentEnabled, depth) {
  nodes.forEach((node, index) => {
   const effective = parentEnabled && node.enabled !== false;
   total++; if (effective) available++;
   if (node.id === selectedCurriculumId) selected = {node, nodes, index, parentEnabled};
   const visible = !term || matches(node);
   const box = document.createElement("div"); box.className = "curriculum-node"; box.hidden = !visible;
   const row = document.createElement("div"); row.className = "curriculum-row";
   if (node.items?.length) {
    const toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "curriculum-toggle"; toggle.dataset.toggleId = node.id;
    const open = !!term || expandedCurriculum.has(node.id); toggle.textContent = open ? "−" : "+";
    toggle.setAttribute("aria-label", term ? "Expandido durante la búsqueda: " + node.titulo : (open ? "Contraer " : "Expandir ") + node.titulo); toggle.setAttribute("aria-expanded", String(open)); toggle.disabled = !courseReady || !!term;
    toggle.addEventListener("click", () => { if (expandedCurriculum.has(node.id)) expandedCurriculum.delete(node.id); else expandedCurriculum.add(node.id); renderizarBorrador(); const replacement = [...tree.querySelectorAll("button")].find(el => el.dataset.toggleId === node.id); if (replacement) replacement.focus(); }); row.append(toggle);
   }
   const button = document.createElement("button"); button.type = "button"; button.className = "curriculum-select"; button.dataset.nodeId = node.id; button.disabled = !courseReady; button.setAttribute("aria-pressed", String(node.id === selectedCurriculumId));
   const type = node.items?.length ? (depth === 0 ? "Módulo" : "Sección") : "Elemento";
   const state = node.enabled === false ? "Deshabilitado individualmente" : effective ? "Disponible" : "No disponible por herencia";
   button.textContent = type + " · " + node.titulo + " (" + node.id + ") · " + state;
   button.addEventListener("click", () => { selectedCurriculumId = node.id; renderizarBorrador(); const replacement = [...tree.querySelectorAll("button")].find(el => el.dataset.nodeId === node.id); if (replacement) replacement.focus(); }); row.append(button); box.append(row);
   if (node.items?.length) { const children = document.createElement("div"); children.className = "curriculum-children"; children.hidden = !term && !expandedCurriculum.has(node.id); append(node.items, children, effective, depth + 1); box.append(children); }
   container.append(box);
  });
 }
 append(draft.estructura, tree, true, 0);
 summary.textContent = `${total} elementos · ${available} disponibles · ${total - available} no disponibles`;
 if (selected) mostrarDetalleCurriculo(draft, selected, detail);
 else detail.textContent = "Seleccione un elemento del currículo.";
}

function guardarBorradorVisual(draft) {
 if (!courseReady || writingCourse || !QuynzaCourseData.valid(draft)) return false;
 document.getElementById("json-editor").value = JSON.stringify(draft, null, 2); renderizarBorrador();
 const selected = [...document.getElementById("curriculum-tree").querySelectorAll("button")].find(button => button.dataset.nodeId === selectedCurriculumId);
 if (selected && !selected.closest("[hidden]")) selected.focus(); else document.getElementById("curriculum-add-root").focus();
 return true;
}
function expandirCurriculo(expand) {
 let draft; try { draft = JSON.parse(document.getElementById("json-editor").value); } catch (_) { return; }
 if (!QuynzaCourseData.valid(draft)) return;
 expandedCurriculum.clear();
 if (expand) { const stack = [...draft.estructura]; while (stack.length) { const node = stack.pop(); if (node.items?.length) { expandedCurriculum.add(node.id); stack.push(...node.items); } } }
 renderizarBorrador();
}
function curriculumButton(label, action, disabled = false) {
 const button = document.createElement("button"); button.type = "button"; button.className = "admin-button"; button.textContent = label; button.disabled = disabled || !courseReady; button.addEventListener("click", action); return button;
}
function mostrarDetalleCurriculo(draft, selected, container) {
 const {node, nodes, index, parentEnabled} = selected;
 const intro = document.createElement("p"); intro.textContent = "Identificador estable: " + node.id + ". Cambiarlo puede desvincular el progreso histórico."; container.append(intro);
 const state = document.createElement("p"); state.textContent = node.enabled === false ? "Deshabilitado individualmente." : parentEnabled ? "Habilitado y disponible." : "Habilitado individualmente; no disponible por herencia."; container.append(state);
 const form = document.createElement("form"); form.className = "curriculum-form";
 contextForm = form; form.addEventListener("input", () => { contextDirty = true; document.getElementById("json-editor").readOnly = true; document.getElementById("draft-status").textContent = "Cambios sin aplicar en el formulario."; });
 const hint = document.createElement("p"); hint.textContent = "Aplique los campos al borrador antes de cambiar de elemento o editar el JSON."; form.append(hint);
 function field(labelText, value) { const label = document.createElement("label"), input = document.createElement("input"); label.textContent = labelText; input.value = value; input.required = true; input.className = "form-control"; label.append(input); form.append(label); return input; }
 const title = field("Título", node.titulo), file = field("Archivo HTML relativo", node.archivo);
 const label = document.createElement("label"), enabled = document.createElement("input"); enabled.type = "checkbox"; enabled.checked = node.enabled !== false; label.append(enabled, document.createTextNode(" Habilitado individualmente")); form.append(label);
 const error = document.createElement("p"); error.setAttribute("role", "alert"); form.append(error);
 const save = document.createElement("button"); save.type = "submit"; save.className = "admin-button admin-button--primary"; save.textContent = "Aplicar al borrador"; save.disabled = !courseReady; form.append(save);
 form.addEventListener("submit", event => { event.preventDefault(); if (!courseReady) return; const oldTitle = node.titulo, oldFile = node.archivo, hadEnabled = Object.hasOwn(node, "enabled"), oldEnabled = node.enabled; node.titulo = title.value.trim(); node.archivo = file.value.trim(); if (enabled.checked !== (oldEnabled !== false)) node.enabled = enabled.checked; if (!QuynzaCourseData.valid(draft)) { node.titulo = oldTitle; node.archivo = oldFile; if (hadEnabled) node.enabled = oldEnabled; else delete node.enabled; error.textContent = "Indique un título y una ruta HTML relativa válidos."; return; } clearContextForm(); guardarBorradorVisual(draft); });
 container.append(form);
 const actions = document.createElement("div"); actions.className = "curriculum-tools";
 actions.append(curriculumButton("Agregar elemento dentro", () => formularioNuevo(node.id)));
 for (const [labelText, delta] of [["Subir", -1], ["Bajar", 1]]) actions.append(curriculumButton(labelText, async () => { if (!await window.adminConfirm("Cambiar el orden puede afectar la navegación académica. Los identificadores y el historial se conservan.", "Reordenar elemento", "Reordenar")) return; if (!courseReady || writingCourse) return; const target = index + delta; [nodes[index], nodes[target]] = [nodes[target], nodes[index]]; guardarBorradorVisual(draft); }, index + delta < 0 || index + delta >= nodes.length));
 actions.append(curriculumButton("Eliminar del borrador", async () => { if (!await window.adminConfirm("Se eliminará este elemento y todos sus descendientes del borrador, incluidas sus propiedades. El historial académico se conserva, pero puede dejar de estar vinculado al currículo. Para ocultarlo sin eliminarlo, deshabilítelo.", "Eliminar elemento", "Eliminar")) return; if (!courseReady || writingCourse) return; nodes.splice(index, 1); selectedCurriculumId = null; guardarBorradorVisual(draft); }, node.id === "inicio"));
 container.append(actions);
}
function formularioNuevo(parentId) {
 if (!courseReady || writingCourse) return;
 const container = document.getElementById("curriculum-detail"); container.replaceChildren();
 const form = document.createElement("form"); form.className = "curriculum-form";
 contextForm = form; form.addEventListener("input", () => { contextDirty = true; document.getElementById("json-editor").readOnly = true; document.getElementById("draft-status").textContent = "Cambios sin aplicar en el formulario."; });
 const heading = document.createElement("h4"); heading.textContent = parentId ? "Nuevo elemento dentro de " + parentId : "Nuevo elemento raíz"; form.append(heading);
 function field(labelText) { const label = document.createElement("label"), input = document.createElement("input"); label.textContent = labelText; input.required = true; input.className = "form-control"; label.append(input); form.append(label); return input; }
 const id = field("Identificador estable"), title = field("Título"), file = field("Archivo HTML relativo");
 const error = document.createElement("p"); error.setAttribute("role", "alert"); form.append(error);
 const submit = document.createElement("button"); submit.type = "submit"; submit.className = "admin-button admin-button--primary"; submit.textContent = "Agregar al borrador"; form.append(submit, curriculumButton("Cancelar", async () => { if (contextDirty && !await window.adminConfirm("¿Descartar los campos sin aplicar?", "Cancelar elemento", "Descartar")) return; clearContextForm(); renderizarBorrador(); }));
 form.addEventListener("submit", event => { event.preventDefault(); if (!courseReady || writingCourse) return; let draft; try { draft = JSON.parse(document.getElementById("json-editor").value); } catch (_) { return; } if (!QuynzaCourseData.valid(draft)) return; let target = draft.estructura; if (parentId) { const stack = [...draft.estructura]; let parent; while (stack.length) { const node = stack.pop(); if (node.id === parentId) { parent = node; break; } if (node.items) stack.push(...node.items); } if (!parent) return; target = parent.items || (parent.items = []); } const node = {id:id.value.trim(), titulo:title.value.trim(), archivo:file.value.trim()}; target.push(node); if (!QuynzaCourseData.valid(draft)) { error.textContent = "Revise el identificador único, el título y la ruta HTML relativa."; return; } clearContextForm(); selectedCurriculumId = node.id; if (parentId) expandedCurriculum.add(parentId); guardarBorradorVisual(draft); });
 container.append(form); id.focus();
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
 if (currentCourseId && borradorPendiente() && !preserve && !await window.adminConfirm("Hay cambios pendientes. ¿Descartarlos para preparar otro curso?", "Descartar borrador", "Descartar")) return;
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
 expandedCurriculum.clear(); selectedCurriculumId = null; lastCurriculumSearch = ""; document.getElementById("curriculum-search").value = ""; document.getElementById("course-reload-version").hidden = true; habilitarCurso(true); document.getElementById("btn-probar-curso").disabled = true;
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
   if (!definite) document.getElementById("course-reload-version").hidden = false;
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
  cargarCursos(); return;
 }
 mostrarResultadosValidacion(validarEstructuraCurso(json)); courseNotice("La estructura del JSON es inválida.");
}
function idsCurriculo(data) {
 const ids = new Set(), stack = [...(data?.estructura || [])];
 while (stack.length) { const node = stack.pop(); ids.add(node.id); if (Array.isArray(node.items)) stack.push(...node.items); }
 return ids;
}
async function guardarCambiosJson() {
 if (!currentCourseId || !courseReady || writingCourse) return;
 let parsed; try { parsed = JSON.parse(document.getElementById("json-editor").value); } catch (e) { courseNotice("El JSON no es válido: " + e.message); return; }
 if (courseMode === "create" && ![parsed?.titulo, parsed?.title, parsed?.curso?.titulo, parsed?.curso?.title].some(value => typeof value === "string" && value.trim())) { courseNotice("El JSON debe incluir el nombre del curso."); return; }
 const validation = validarEstructuraCurso(parsed); mostrarResultadosValidacion(validation);
 if (validation.errors.length) { courseNotice("La estructura del JSON es inválida."); return; }
 const courseId = currentCourseId, revision = selectionRevision;
 const action = courseMode === "create" ? "create" : "save";
 const currentIds = idsCurriculo(parsed), removed = [...idsCurriculo(currentJsonOriginal)].filter(id => !currentIds.has(id));
 if (removed.length && !await window.adminConfirm("El borrador ya no contiene estos identificadores: " + removed.join(", ") + ". Eliminarlos o cambiarlos puede desvincular el progreso histórico. El historial se conserva.", "Cambios en identificadores", "Continuar")) return;
 if (reviewServerVersion && !await window.adminConfirm("El curso cambió o el guardado anterior fue incierto. ¿Guardar este borrador sobre la versión consultada?", "Revisar conflicto", "Continuar")) return;
 if (!await window.adminConfirm((action === "create" ? "¿Registrar" : "¿Guardar cambios en") + " el curso " + courseId + "?", "Confirmar guardado", "Guardar")) return;
 await escribirCurso(COURSES_ENDPOINT, {action, course_id:courseId, json_data:parsed, expected_updated_at:currentCourseVersion}, parsed, courseId, revision);
}

async function revertirCambiosJson() {
    if (!currentJsonOriginal || !courseReady || writingCourse || !await window.adminConfirm("¿Descartar los cambios pendientes?", "Descartar borrador", "Descartar")) return;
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
 try { json = JSON.parse(await file.text()); } catch (_) { courseNotice("El archivo JSON no es válido."); evt.target.value = ""; return; }
 if (revision !== selectionRevision || !courseReady || writingCourse) return;
 const validation = validarEstructuraCurso(json); mostrarResultadosValidacion(validation);
 if (validation.errors.length) { courseNotice("La estructura del JSON es inválida."); evt.target.value = ""; return; }
 if (!await window.adminConfirm("El archivo reemplazará el borrador completo, incluidas propiedades y recursos que no estén en él. Los cambios de identificadores pueden desvincular progreso histórico.", "Importar JSON", "Reemplazar borrador")) { evt.target.value = ""; return; }
 if (revision !== selectionRevision || !courseReady || writingCourse) { evt.target.value = ""; return; }
 document.getElementById("json-editor").value = JSON.stringify(json, null, 2);
 renderizarBorrador();
 evt.target.value = "";
}
