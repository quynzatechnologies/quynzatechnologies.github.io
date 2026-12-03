/* ============================================================
   courses_admin.js – Administrador de cursos (JSON maestro)
   ============================================================ */

const COURSES_ENDPOINT = "/admin/courses";

let stateCourses = [];
let currentCourseId = null;
let currentJsonOriginal = null;
let selectionRevision = 0, courseReady = false, writingCourse = false, requestedCourseId = null;

document.addEventListener("DOMContentLoaded", () => {
    // Verificar sesión admin
    if (localStorage.getItem("logueado-admin") !== "true") {
        window.location.href = "/admin/login_admin.html";
        return;
    }

    // Detectar curso desde el hash de la URL
    const hash = window.location.hash.replace("#", "").trim();

    if (hash === "logica" || hash === "iot" || hash === "micropython") {
        // Simula que el usuario seleccionó un curso
        seleccionarCurso(hash);


    }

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

    const username = localStorage.getItem("admin-username");
    if (username) {
        el.textContent = "👤 " + username;
    }
});

/* ============================================================
   Helpers fetch
   ============================================================ */

function courseError(r, escritura = false) {
 if (escritura && ["timeout", "network", "unexpected"].includes(r.type)) return "No pudo confirmarse la escritura. Vuelva a consultar el curso antes de operar.";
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
}
async function cargarCursos() {
 const status = document.getElementById("courses-status"); status.textContent = "Cargando cursos...";
 const result = await QuynzaAPI.request(COURSES_ENDPOINT + "?action=list");
 if (!result.ok || !Array.isArray(result.data.data) || !result.data.data.every(row => row && typeof row === "object" && typeof row.course_id === "string")) {
  status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " Se conserva la lista anterior, si existe."; return;
 }
 stateCourses = result.data.data;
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
 const revision = ++selectionRevision; requestedCourseId = courseId; habilitarCurso(false);
 const status = document.getElementById("courses-status"); status.textContent = "Consultando curso...";
 const result = await QuynzaAPI.request(COURSES_ENDPOINT + "?action=get&course_id=" + encodeURIComponent(courseId));
 if (revision !== selectionRevision) return;
 const data = result.ok && result.data.data;
 if (!result.ok || !data || typeof data !== "object" || Array.isArray(data) || data.course_id !== courseId || !data.json_data || typeof data.json_data !== "object" || Array.isArray(data.json_data)) {
  status.textContent = courseError(result.ok ? {type:"unexpected"} : result) + " La selección no se confirmó; vuelva a seleccionarla."; return;
 }
 currentCourseId = courseId; currentJsonOriginal = data.json_data;
 document.getElementById("curso-seleccionado-label").textContent = "Curso seleccionado: " + inferCourseTitle(currentJsonOriginal, courseId) + " (" + courseId + ")";
 document.getElementById("json-editor").value = JSON.stringify(currentJsonOriginal, null, 2);
 habilitarCurso(true); status.textContent = ""; await ejecutarValidacion(currentJsonOriginal);
}

/* ============================================================
   3. Validación estructural + archivos reales
   ============================================================ */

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
    const errors = [];
    const warnings = [];

    if (!json || typeof json !== "object") {
        errors.push("El JSON raíz no es un objeto.");
        return { errors, warnings, summary: null };
    }

    const ids = [];
    let lessonCount = 0;
    let nodesCount = 0;

    function traverse(node) {
        if (Array.isArray(node)) {
            node.forEach(traverse);
            return;
        }
        if (!node || typeof node !== "object") return;

        nodesCount++;

        if (node.id) {
            ids.push(node.id);
        }

        if (node.content || node.content_html || node.archivo || node.file) {
            lessonCount++;
        }

        for (const k in node) {
            if (Object.prototype.hasOwnProperty.call(node, k)) {
                traverse(node[k]);
            }
        }
    }

    traverse(json);

    const idCounts = ids.reduce((acc, id) => {
        acc[id] = (acc[id] || 0) + 1;
        return acc;
    }, {});
    const duplicatedIds = Object.keys(idCounts).filter(id => idCounts[id] > 1);

    if (duplicatedIds.length > 0) {
        errors.push(`Existen IDs duplicados: ${duplicatedIds.join(", ")}`);
    }

    if (lessonCount === 0) {
        warnings.push("No se detectaron nodos que parezcan lecciones (sin campos content/content_html/archivo/file).");
    }

    const summary = {
        totalNodos: nodesCount,
        totalIds: ids.length,
        idsUnicos: ids.length - duplicatedIds.length,
        leccionesDetectadas: lessonCount
    };

    return { errors, warnings, summary };
}

async function validarArchivosCurso(courseId, json) {
    const errors = [];
    const warnings = [];
    const archivos = new Set();

    // 1) Buscar todos los nodos con campo "archivo"
    function buscarArchivos(node) {
        if (Array.isArray(node)) {
            node.forEach(buscarArchivos);
            return;
        }
        if (!node || typeof node !== "object") return;

        if (node.archivo) {
            archivos.add(node.archivo);
        }

        for (const k in node) {
            if (Object.prototype.hasOwnProperty.call(node, k)) {
                buscarArchivos(node[k]);
            }
        }
    }

    buscarArchivos(json);

    const totalArchivos = archivos.size;

    if (totalArchivos === 0) {
        warnings.push("No se encontraron campos 'archivo' en el JSON.");
        return {
            errors,
            warnings,
            summary: {
                archivosTotales: 0,
                archivosOk: 0,
                archivosFaltantes: 0
            }
        };
    }

    // 2) Rutas base según curso
    const baseMap = {
        logica: "/products/curso_logica/contenido/",
        iot: "/products/curso_iot/contenido/",
        micropython: "/products/curso_micropython/contenido/"
    };

    const basePath = baseMap[courseId];
    if (!basePath) {
        errors.push("La ruta base del curso no está definida.");
        return {
            errors,
            warnings,
            summary: {
                archivosTotales: totalArchivos,
                archivosOk: 0,
                archivosFaltantes: totalArchivos
            }
        };
    }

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
                errors.push(`Archivo no encontrado (${resp.status}): ${fullUrl}`);
            }
        } catch (e) {
            missingCount++;
            errors.push(`Error al intentar acceder: ${fullUrl}`);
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

async function escribirCurso(path, body, json, courseId, revision) {
 if (writingCourse || !courseReady || revision !== selectionRevision) return;
 writingCourse = true; habilitarCurso(false);
 const result = await QuynzaAPI.request(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});
 writingCourse = false;
 if (revision !== selectionRevision && requestedCourseId === courseId) { ++selectionRevision; habilitarCurso(false); document.getElementById("courses-status").textContent = "El curso puede haber cambiado. Vuelva a seleccionarlo."; }
 const valid = result.ok && Array.isArray(result.data.data) && result.data.data.some(row => row && row.course_id === courseId) && typeof result.data.message === "string";
 if (!valid) {
  const fallo = result.ok ? {type:"unexpected"} : result; alert(courseError(fallo, true));
  if (revision === selectionRevision) { if (["timeout", "network", "unexpected"].includes(fallo.type)) document.getElementById("courses-status").textContent = courseError(fallo, true); else habilitarCurso(true); }
  return;
 }
 alert(path.endsWith("courses_upload") ? "JSON cargado correctamente." : "Cambios guardados correctamente.");
 if (revision === selectionRevision) { currentJsonOriginal = json; document.getElementById("json-editor").value = JSON.stringify(json, null, 2); habilitarCurso(true); }
 cargarCursos();
}
async function guardarCambiosJson() {
 if (!currentCourseId || !courseReady || writingCourse) return;
 let parsed; try { parsed = JSON.parse(document.getElementById("json-editor").value); } catch (e) { alert("El JSON no es válido: " + e.message); return; }
 const courseId = currentCourseId, revision = selectionRevision;
 if (!confirm("¿Guardar cambios en Supabase para el curso " + courseId + "?")) return;
 await escribirCurso(COURSES_ENDPOINT, {action:"save", course_id:courseId, json_data:parsed, updated_by:localStorage.getItem("admin-username") || null}, parsed, courseId, revision);
}

function revertirCambiosJson() {
    if (!currentJsonOriginal) return;
    const editor = document.getElementById("json-editor");
    editor.value = JSON.stringify(currentJsonOriginal, null, 2);
    ejecutarValidacion(currentJsonOriginal);
}

/* ============================================================
   5. Probar curso (abrir SPA)
   ============================================================ */

function probarCurso() {
    if (!currentCourseId) return;
    const url = `/products/curso_${currentCourseId}/index.html?preview=true`;
    window.open(url, "_blank");
}


async function handleFileUpload(evt) {
 const file = evt.target.files[0]; if (!file || !courseReady || writingCourse) return;
 const courseId = currentCourseId, revision = selectionRevision; let json;
 try { json = JSON.parse(await file.text()); } catch (_) { alert("El archivo JSON no es válido."); return; }
 if (revision !== selectionRevision || !courseReady || writingCourse) return;
 if (!confirm("¿Cargar archivo JSON para el curso '" + courseId + "'? Esto reemplazará la versión actual.")) return;
 await escribirCurso("/admin/courses_upload", {course_id:courseId, json_data:json, updated_by:localStorage.getItem("admin-user") || null}, json, courseId, revision);
 evt.target.value = "";
}
