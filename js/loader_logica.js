/**
 * ============================================================
 *  loader_logica.js
 *  SPA para el Curso de Lógica Digital
 * ============================================================
 *
 *  Este script:
 *   - carga el archivo maestro curso_logica.json
 *   - construye el menú lateral dinámicamente
 *   - genera los breadcrumbs
 *   - genera navegación prev/next
 *   - carga contenido HTML parcial dentro de #content
 *   - actualiza la URL con history.pushState()
 *   - reacciona a back/forward del navegador
 *
 *  Requiere:
 *   - contenido/index.html (contenedor SPA)
 *   - contenido/curso_logica.json (archivo maestro)
 *   - archivos parciales content.html
 *
 * ============================================================
 */

let COURSE_DATA = null;        // JSON completo
let ID_TO_NODE = {};           // { id: nodo }
let PATHS = {};                // { id: [ {id,titulo}, ... ] }
let ORDER = [];                // Lista lineal de IDs en orden de navegación
let lessonRequest = 0;
let presentedLesson = null;


/* ============================================================
   INICIALIZACIÓN PRINCIPAL
   ============================================================ */
function authorizedStudent() {
    const guard = window.QuynzaAuthGuard;
    const identity = guard.isAuthorized() && guard.identity();
    return identity && identity.role === "student" ? identity : null;
}

document.addEventListener("DOMContentLoaded", async () => {
    await QuynzaAuthGuard.ready();
    const identity = authorizedStudent();
    if (!identity) return;
    const result = await QuynzaCourseData.load("logica", "/products/curso_logica/contenido/curso_logica.json");
    if (authorizedStudent() !== identity) return;
    if (!result.ok) {
        const message = document.createElement("p");
        message.className = "alert alert-warning";
        message.textContent = "No se pudo cargar el curso. Recarga la página para volver a intentarlo.";
        document.getElementById("content").appendChild(message);
        return;
    }
    const availableCourse = QuynzaCourseData.available(result.data);
    const progreso = await ProgresoState.init("logica", availableCourse.estructura);
    if (authorizedStudent() !== identity || !progreso) return;
    COURSE_DATA = availableCourse;
    buildMappings();
    buildSidebar();
    highlightCompletedLessons("logica");
    const el = document.getElementById("usuario-curso");
    if (el) el.textContent = "👤 " + identity.user.username;
    if (!Object.keys(ID_TO_NODE).length) {
        document.getElementById("content").textContent = "No hay lecciones disponibles en este curso.";
        document.getElementById("btn-prev").style.visibility = "hidden";
        document.getElementById("btn-next").style.visibility = "hidden";
    } else if (progreso.ultima_leccion && ID_TO_NODE[progreso.ultima_leccion]) {
        loadLesson(progreso.ultima_leccion, false);
    } else {
        loadInitialLesson();
    }
});


/* ============================================================
   1. Cargar JSON maestro del curso
   ============================================================ */
/* ============================================================
   2. Crear mapeos:
        - ID_TO_NODE: acceso directo
        - PATHS: breadcrumbs
        - ORDER: lista lineal para prev/next
   ============================================================ */
function buildMappings() {
    ID_TO_NODE = {};
    PATHS = {};
    ORDER = [];

    function traverse(node, path) {
        const currentPath = [...path, { id: node.id, titulo: node.titulo }];
        ID_TO_NODE[node.id] = node;
        PATHS[node.id] = currentPath;

        // Solo agregar a ORDER si el nodo tiene archivo
        if (node.archivo && !node.excluirOrden) {
            ORDER.push(node.id);
        }

        if (node.items) {
            for (const child of node.items) {
                traverse(child, currentPath);
            }
        }
    }

    for (const top of COURSE_DATA.estructura) {
        traverse(top, []);
    }
}


/* ============================================================
   3. Construcción del menú lateral dinámico
   ============================================================ */
let sidebarSubmenuIndex = 0;

function buildSidebar() {
    sidebarSubmenuIndex = 0;
    const container = document.getElementById("aside-nav-curso-logica-container");
    container.innerHTML = "";

    // Creamos el <aside class="sidebar">
    const aside = document.createElement("aside");
    aside.classList.add("sidebar");

    // UL raíz del curso
    const rootUl = document.createElement("ul");
    rootUl.classList.add("current");

    // Construimos los nodos de primer nivel (equivalente a toctree-l1)
    COURSE_DATA.estructura.forEach(node => {
        const li = buildMenuNode(node, 1);
        rootUl.appendChild(li);
    });

    aside.appendChild(rootUl);
    container.appendChild(aside);
    if (window.QuynzaAcademicProgress) window.QuynzaAcademicProgress.mount("logica", COURSE_DATA.estructura, container, () => highlightCompletedLessons("logica"));
}

/**
 * Construye un <li> de menú para cualquier nivel.
 * level = 1 → toctree-l1
 * level = 2 → toctree-l2
 * level = 3 → toctree-l3
 */
function buildMenuNode(node, level) {
    const li = document.createElement("li");
    li.classList.add(`toctree-l${level}`);

    // <a> con el título
    const a = document.createElement("a");
    a.textContent = node.titulo;
    a.href = "#";
    a.dataset.lesson = node.id;
    a.addEventListener("click", onMenuClick);
    li.appendChild(a);

    // Si tiene hijos, añadimos el span.submenu-toggle y el <ul> anidado
    if (node.items && node.items.length > 0) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.setAttribute("aria-label", `Expandir o contraer ${node.titulo}`);
        toggle.setAttribute("aria-expanded", "false");
        const submenuId = `submenu-logica-${++sidebarSubmenuIndex}`;
        toggle.setAttribute("aria-controls", submenuId);
        toggle.classList.add("submenu-toggle");
        toggle.textContent = "▸";
        li.appendChild(toggle);

        const ulChild = document.createElement("ul");
        ulChild.id = submenuId;
        ulChild.hidden = true;
        li.classList.add("has-submenu");
        node.items.forEach(child => {
            const childLi = buildMenuNode(
                child,
                Math.min(level + 1, 3) // hasta toctree-l3 como máximo
            );
            ulChild.appendChild(childLi);
        });
        li.appendChild(ulChild);
    }

    return li;
}


/* ============================================================
   4. Manejar clics del menú lateral
   ============================================================ */
function onMenuClick(e) {
    e.preventDefault();
    const lessonId = e.currentTarget.dataset.lesson;
    loadLesson(lessonId);
}


/* ============================================================
   5. Cargar lección dentro de #content
   ============================================================ */
async function loadLesson(lessonId, pushState = true, anchorId = null) {
    const identity = authorizedStudent();
    if (!identity) return;
    const lesson = ID_TO_NODE[lessonId];
    if (!lesson) {
        console.error("Lección no encontrada:", lessonId);
        return;
    }
    const request = ++lessonRequest;
    const current = () => request === lessonRequest && authorizedStudent() === identity;
    const preserveContentFocus = () => {
        const content = document.getElementById("content");
        if (document.activeElement && content.contains(document.activeElement)) {
            const heading = document.querySelector("#heading-breadcrumbs h1");
            if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus(); }
        }
    };

    try {
        const html = await fetch(`/products/curso_logica/contenido/${lesson.archivo}`)
            .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
        if (!current()) return;
        preserveContentFocus();
        document.getElementById("content").innerHTML = html;
        presentedLesson = {};
        insertCompletionButton("logica", lessonId);
    } catch (err) {
        if (!current()) return;
        preserveContentFocus();
        console.error("Error cargando archivo HTML:", err);
        document.getElementById("content").innerHTML = "<p role=\"alert\">Error cargando contenido.</p>";
        presentedLesson = null;
        return;
    }

    // Actualizar título H1
    const h1 = document.querySelector("#heading-breadcrumbs h1");
    if (h1) h1.textContent = lesson.titulo;

    // Actualizar título <title>
    document.title = lesson.titulo + " - Curso de Lógica Digital";

    updateBreadcrumbs(lessonId);
    updatePrevNext(lessonId);
    highlightActiveLesson(lessonId);
    activateContentLinks();

    if (anchorId) {
        const el = document.getElementById(anchorId);
        if (el) {
            el.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "instant" : "smooth" });
        } else {
            window.scrollTo({ top: 0, behavior: (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "instant" : "smooth" });
        }
    } else {
        window.scrollTo({ top: 0, behavior: (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "instant" : "smooth" });
    }

    if (pushState) {
        history.pushState({ lessonId }, "", `?lesson=${lessonId}`);
    }

    // Registrar progreso
    if (!authorizedStudent()) return;
    const progressContext = ProgresoState.getState("logica");
    const displayedLesson = presentedLesson;
    const displayedContent = document.getElementById("content");
    const displayedButton = document.getElementById("btn-completar");
    Promise.resolve(ProgresoState.onLessonChange("logica", lessonId)).then(result => {
        if (!result?.ok || !progressContext || authorizedStudent() !== identity ||
            presentedLesson !== displayedLesson || document.getElementById("content") !== displayedContent ||
            !window.QuynzaAuthGuard.hasCourseAccess("logica") ||
            ProgresoState.getState("logica") !== progressContext) return;
        highlightCompletedLessons("logica");
        if (displayedButton && document.getElementById("btn-completar") === displayedButton &&
            displayedContent.contains(displayedButton))
            insertCompletionButton("logica", lessonId);
    });

    // Actualizar menú lateral ✔/✘
    highlightCompletedLessons("logica");
}

function insertCompletionButton(courseId, lessonId) {
    const st = ProgresoState.getState(courseId);
    const isCompleted = st?.completadas?.has(lessonId);

    const contentDiv = document.getElementById("content");

    // Eliminar botón previo
    const oldBtn = document.getElementById("btn-completar");
    const restoreFocus = oldBtn && document.activeElement === oldBtn;
    if (oldBtn) oldBtn.remove();

    const btn = document.createElement("button");
    btn.id = "btn-completar";
    btn.type = "button";
    btn.dataset.lesson = lessonId;
    btn.className = "btn academic-completion " + (isCompleted ? "is-completed" : "is-pending");
    btn.textContent = isCompleted ? "\u2713 Completado (desmarcar)" : "\u25cb Marcar como completado";

    btn.addEventListener("click", () => {
        if (!authorizedStudent()) return;
        toggleCompletionState(courseId, lessonId);
        insertCompletionButton(courseId, lessonId);
        highlightCompletedLessons(courseId);
    });

    contentDiv.appendChild(btn);
    if (restoreFocus) btn.focus();
}

function toggleCompletionState(courseId, lessonId) {
    if (authorizedStudent()) ProgresoState.toggleCompletado(courseId, lessonId);
}


/* ============================================================
   6. Construir breadcrumbs dinámicos
   ============================================================ */
function updateBreadcrumbs(lessonId) {
    const bc = document.getElementById("breadcrumbs");
    bc.innerHTML = "";

    // 1. Agregar el item raíz (Inicio)
    const rootLi = document.createElement("li");
    rootLi.classList.add("wy-li");

    if (lessonId !== "inicio" && ID_TO_NODE.inicio) {
        // Inicio es clicable si NO estamos en inicio
        const rootA = document.createElement("a");
        rootA.textContent = "Inicio";
        rootA.href = "#";
        rootA.dataset.lesson = "inicio";
        rootA.addEventListener("click", onMenuClick);
        rootLi.appendChild(rootA);
    } else {
        // Si estamos en inicio → mostrar como elemento actual
        const span = document.createElement("span");
        span.textContent = "Inicio";
        span.classList.add("not-active");
        rootLi.appendChild(span);
    }

    bc.appendChild(rootLi);

    // 2. Breadcrumbs derivados del árbol PATHS
    const path = PATHS[lessonId];

    // Si estamos en inicio, no agregamos más
    if (lessonId === "inicio") return;

    path.forEach((level, idx) => {
        // Evitar duplicar "inicio" en el breadcrumb
        if (level.id === "inicio") return;

        const li = document.createElement("li");
        li.classList.add("wy-li");

        const isLast = (idx === path.length - 1);

        if (isLast) {
            // Nivel actual → no es link, tiene clase not-active
            const span = document.createElement("span");
            span.textContent = level.titulo;
            span.classList.add("not-active");
            li.appendChild(span);
        } else {
            // Niveles superiores → son links
            const a = document.createElement("a");
            a.textContent = level.titulo;
            a.href = "#";
            a.dataset.lesson = level.id;
            a.addEventListener("click", onMenuClick);
            li.appendChild(a);
        }

        bc.appendChild(li);
    });
}


/* ============================================================
   7. Generar botones Prev / Next
   ============================================================ */
function updatePrevNext(lessonId) {
    const idx = ORDER.indexOf(lessonId);
    const btnPrev = document.getElementById("btn-prev");
    const btnNext = document.getElementById("btn-next");
    let prevId = null, nextId = null;

    if (ID_TO_NODE[lessonId]) {
        if (lessonId === "recopilacion_ejercicios" || lessonId === "glosario") {
            // Estas páginas terminan la navegación; volver a inicio si está disponible.
            prevId = ID_TO_NODE.inicio ? "inicio" :
                (idx > 0 ? ORDER[idx - 1] : ORDER.find(id => id !== lessonId) ||
                    Object.keys(ID_TO_NODE).find(id => id !== lessonId) || null);
        } else {
            prevId = idx > 0 ? ORDER[idx - 1] :
                (idx < 0 && ID_TO_NODE.inicio && lessonId !== "inicio" ? "inicio" : null);
            nextId = idx >= 0 && idx < ORDER.length - 1 ? ORDER[idx + 1] : null;
        }
    }

    if (prevId) {
        btnPrev.style.visibility = "visible";
        btnPrev.textContent = "← Anterior";
        btnPrev.dataset.lesson = prevId;
        btnPrev.onclick = () => loadLesson(prevId);
    } else {
        btnPrev.style.visibility = "hidden";
        btnPrev.textContent = "";
        delete btnPrev.dataset.lesson;
        btnPrev.onclick = null;
    }
    if (nextId) {
        btnNext.style.visibility = "visible";
        btnNext.textContent = "Siguiente →";
        btnNext.dataset.lesson = nextId;
        btnNext.onclick = () => loadLesson(nextId);
    } else {
        btnNext.style.visibility = "hidden";
        btnNext.textContent = "";
        delete btnNext.dataset.lesson;
        btnNext.onclick = null;
    }
}


/* ============================================================
   8. Cargar lección inicial (inicio) o por parámetro ?lesson=
   ============================================================ */
function loadInitialLesson() {
    const lessonId = new URLSearchParams(window.location.search).get("lesson");
    const fallback = ID_TO_NODE.inicio ? "inicio" : (ORDER[0] || Object.keys(ID_TO_NODE)[0]);
    if (lessonId && ID_TO_NODE[lessonId]) loadLesson(lessonId, false);
    else if (fallback) loadLesson(fallback, false);
}


/* ============================================================
   9. Manejar navegación del navegador (Back / Forward)
   ============================================================ */
window.onpopstate = function (event) {
    if (event.state?.lessonId) {
        loadLesson(event.state.lessonId, false);
    }
};

/* ============================================================
   10. Resaltar lección activa y abrir submenús correspondientes
   ============================================================ */
function highlightActiveLesson(lessonId) {
    if (window.QuynzaSidebarNav) {
        window.QuynzaSidebarNav.highlight("aside-nav-curso-logica-container", lessonId);
    }
}


/* ============================================================
   Convertir <a data-lesson=""> en enlaces SPA
   ============================================================ */
function activateContentLinks() {
    const links = document.querySelectorAll("#content a[data-lesson]");

    links.forEach(a => {
        a.addEventListener("click", (e) => {
            e.preventDefault();

            const lessonId = a.dataset.lesson;
            let anchorId = null;

            const href = a.getAttribute("href") || "";
            if (href.startsWith("#") && href.length > 1) {
                anchorId = href.substring(1);
            }

            loadLesson(lessonId, true, anchorId);
        });
    });
}

/* ============================================================
   12. Marcar lecciones completadas con ✔ en el menú
   ============================================================ */
function highlightCompletedLessons(courseId) {
    const st = ProgresoState.getState(courseId);
    if (!st) return;
    document.querySelectorAll(".sidebar a[data-lesson]").forEach(link => {
        if (link.dataset.originalText === undefined) link.dataset.originalText = link.textContent;
        link.textContent = link.dataset.originalText;
        link.classList.remove("completed");
        if (st.completadas.has(link.dataset.lesson)) {
            link.classList.add("completed");
            const indicator = document.createElement("span");
            indicator.style.color = "green";
            indicator.style.fontWeight = "bold";
            indicator.textContent = " \u2714";
            link.appendChild(indicator);
        }
    });
}
