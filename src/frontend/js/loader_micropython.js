/**
 * ============================================================
 *  loader_micropython.js
 *  SPA para el Curso de MicroPython
 * ============================================================
 */

let COURSE_DATA = null;
let ID_TO_NODE = {};
let PATHS = {};
let ORDER = [];
let lessonRequest = 0;
let presentedLesson = null;

/* ============================================================
   INICIALIZACIÓN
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
    const result = await QuynzaCourseData.load("micropython", "/products/curso_micropython/contenido/curso_micropython.json");
    if (authorizedStudent() !== identity) return;
    if (!result.ok) {
        const message = document.createElement("p");
        message.className = "alert alert-warning";
        message.textContent = "No se pudo cargar el curso. Recarga la página para volver a intentarlo.";
        document.getElementById("content").appendChild(message);
        return;
    }
    const availableCourse = QuynzaCourseData.available(result.data);
    const progreso = await ProgresoState.init("micropython", availableCourse.estructura);
    if (authorizedStudent() !== identity || !progreso) return;
    COURSE_DATA = availableCourse;
    buildMappings();
    buildSidebar();
    highlightCompletedLessons("micropython");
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
   1. Cargar curso_micropython.json
   ============================================================ */
/* ============================================================
   2. Crear mappings: ID_TO_NODE, PATHS, ORDER
   ============================================================ */
function buildMappings() {
    ID_TO_NODE = {};
    PATHS = {};
    ORDER = [];

    function traverse(node, path) {
        const currentPath = [...path, { id: node.id, titulo: node.titulo }];

        ID_TO_NODE[node.id] = node;
        PATHS[node.id] = currentPath;

        if (node.archivo && !node.excluirOrden) {
            ORDER.push(node.id);
        }

        if (node.items) {
            node.items.forEach(child => traverse(child, currentPath));
        }
    }

    COURSE_DATA.estructura.forEach(top => traverse(top, []));
}


/* ============================================================
   3. Construcción del menú lateral
   ============================================================ */
let sidebarSubmenuIndex = 0;

function buildSidebar() {
    sidebarSubmenuIndex = 0;
    const container = document.getElementById("aside-nav-curso-micropython-container");
    container.innerHTML = "";

    const aside = document.createElement("aside");
    aside.classList.add("sidebar");

    const rootUl = document.createElement("ul");
    rootUl.classList.add("current");

    COURSE_DATA.estructura.forEach(node =>
        rootUl.appendChild(buildMenuNode(node, 1))
    );

    aside.appendChild(rootUl);
    container.appendChild(aside);
    if (window.QuynzaAcademicProgress) window.QuynzaAcademicProgress.mount("micropython", COURSE_DATA.estructura, container, () => highlightCompletedLessons("micropython"));
}


function buildMenuNode(node, level) {
    const li = document.createElement("li");
    li.classList.add(`toctree-l${level}`);

    const a = document.createElement("a");
    a.textContent = node.titulo;
    a.href = "#";
    a.dataset.lesson = node.id;
    a.addEventListener("click", onMenuClick);
    li.appendChild(a);

    if (node.items && node.items.length > 0) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.setAttribute("aria-label", `Expandir o contraer ${node.titulo}`);
        toggle.setAttribute("aria-expanded", "false");
        const submenuId = `submenu-micropython-${++sidebarSubmenuIndex}`;
        toggle.setAttribute("aria-controls", submenuId);
        toggle.classList.add("submenu-toggle");
        toggle.textContent = "▸";
        li.appendChild(toggle);

        const ul = document.createElement("ul");
        ul.id = submenuId;
        ul.hidden = true;
        li.classList.add("has-submenu");
        node.items.forEach(child =>
            ul.appendChild(buildMenuNode(child, Math.min(level + 1, 3)))
        );
        li.appendChild(ul);
    }

    return li;
}


/* ============================================================
   4. Manejo de clic en menú lateral
   ============================================================ */
function onMenuClick(e) {
    e.preventDefault();
    const lessonId = e.currentTarget.dataset.lesson;
    loadLesson(lessonId);
}


/* ============================================================
   5. Cargar lección content.html dinámicamente
   ============================================================ */
async function loadLesson(lessonId, pushState = true, anchorId = null) {
    const identity = authorizedStudent();
    if (!identity) return;
    const lesson = ID_TO_NODE[lessonId];
    if (!lesson) return console.error("Lección no encontrada:", lessonId);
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
        const html = await fetch(`/products/curso_micropython/contenido/${lesson.archivo}`)
            .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
        if (!current()) return;
        preserveContentFocus();
        document.getElementById("content").innerHTML = html;
        presentedLesson = {};
        insertCompletionButton("micropython", lessonId);
    } catch (err) {
        if (!current()) return;
        preserveContentFocus();
        console.error("Error cargando archivo:", err);
        document.getElementById("content").innerHTML = "<p role=\"alert\">Error cargando contenido.</p>";
        presentedLesson = null;
        return;
    }

    // Actualizar encabezado H1
    const h1 = document.querySelector("#heading-breadcrumbs h1");
    if (h1) h1.textContent = lesson.titulo;

    // Actualizar <title>
    document.title = lesson.titulo + " - Curso de MicroPython";

    updateBreadcrumbs(lessonId);
    updatePrevNext(lessonId);
    highlightActiveLesson(lessonId);
    activateContentLinks();
    activarMiniIDEs();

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
    const progressContext = ProgresoState.getState("micropython");
    const displayedLesson = presentedLesson;
    const displayedContent = document.getElementById("content");
    const displayedButton = document.getElementById("btn-completar");
    Promise.resolve(ProgresoState.onLessonChange("micropython", lessonId)).then(result => {
        if (!result?.ok || !progressContext || authorizedStudent() !== identity ||
            presentedLesson !== displayedLesson || document.getElementById("content") !== displayedContent ||
            !window.QuynzaAuthGuard.hasCourseAccess("micropython") ||
            ProgresoState.getState("micropython") !== progressContext) return;
        highlightCompletedLessons("micropython");
        if (displayedButton && document.getElementById("btn-completar") === displayedButton &&
            displayedContent.contains(displayedButton))
            insertCompletionButton("micropython", lessonId);
    });

    // Actualizar ✔ completadas
    highlightCompletedLessons("micropython");
}

function insertCompletionButton(courseId, lessonId) {
    const st = ProgresoState.getState(courseId);
    const isCompleted = st?.completadas?.has(lessonId);

    const contentDiv = document.getElementById("content");

    // Eliminar botón previo si recargamos una lección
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
   6. Breadcrumbs
   ============================================================ */
function updateBreadcrumbs(lessonId) {
    const bc = document.getElementById("breadcrumbs");
    bc.innerHTML = "";

    const rootLi = document.createElement("li");
    rootLi.classList.add("wy-li");

    if (lessonId !== "inicio" && ID_TO_NODE.inicio) {
        const a = document.createElement("a");
        a.textContent = "Inicio";
        a.href = "#";
        a.dataset.lesson = "inicio";
        a.addEventListener("click", onMenuClick);
        rootLi.appendChild(a);
    } else {
        const span = document.createElement("span");
        span.textContent = "Inicio";
        span.classList.add("not-active");
        rootLi.appendChild(span);
    }

    bc.appendChild(rootLi);

    const path = PATHS[lessonId];
    if (lessonId === "inicio") return;

    path.forEach((level, idx) => {
        if (level.id === "inicio") return;

        const li = document.createElement("li");
        li.classList.add("wy-li");

        const isLast = idx === path.length - 1;

        if (isLast) {
            const span = document.createElement("span");
            span.textContent = level.titulo;
            span.classList.add("not-active");
            li.appendChild(span);
        } else {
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
   7. Prev / Next
   ============================================================ */
function updatePrevNext(lessonId) {
    const idx = ORDER.indexOf(lessonId);
    const btnPrev = document.getElementById("btn-prev");
    const btnNext = document.getElementById("btn-next");
    let prevId = null, nextId = null;

    if (ID_TO_NODE[lessonId]) {
        if (lessonId === "recopilacion_ejercicios") {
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
   8. Cargar lección inicial
   ============================================================ */
function loadInitialLesson() {
    const lessonId = new URLSearchParams(window.location.search).get("lesson");
    const fallback = ID_TO_NODE.inicio ? "inicio" : (ORDER[0] || Object.keys(ID_TO_NODE)[0]);
    if (lessonId && ID_TO_NODE[lessonId]) loadLesson(lessonId, false);
    else if (fallback) loadLesson(fallback, false);
}


/* ============================================================
   9. Back/Forward
   ============================================================ */
window.onpopstate = function (event) {
    if (event.state?.lessonId) {
        loadLesson(event.state.lessonId, false);
    }
};


/* ============================================================
   10. Resaltar activo
   ============================================================ */
function highlightActiveLesson(lessonId) {
    if (window.QuynzaSidebarNav) {
        window.QuynzaSidebarNav.highlight("aside-nav-curso-micropython-container", lessonId);
    }
}


/* ============================================================
   11. Enlaces internos desde el contenido (data-lesson)
   ============================================================ */
function activateContentLinks() {
    const links = document.querySelectorAll("#content a[data-lesson]");

    links.forEach(a => {
        a.addEventListener("click", e => {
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


/**
 * Convierte <div class="ide-python"> en un mini IDE con Ace + Skulpt
 */
function activarMiniIDEs() {
    const bloques = document.querySelectorAll(".ide-python");

    bloques.forEach((bloque, index) => {
        // Conservar los nodos originales hasta que el editor esté listo.
        const originales = Array.from(bloque.childNodes);
        const codigoInicial = bloque.textContent;
        let ide, editor, editorElement;
        try {
            if (typeof ace === "undefined" || typeof ace.edit !== "function") throw new Error("Ace no disponible");
            ide = document.createElement("div");
            ide.className = "mini-ide-container";
            ide.innerHTML = `
                <div id="editor-${index}" class="editor-python"></div>
                <div class="mini-ide-buttons">
                    <button class="btn btn-neutral ejecutar-btn" data-editor="${index}">Ejecutar</button>
                    <button class="btn btn-neutral copiar-btn" data-editor="${index}">Copiar</button>
                    <span class="copiar-feedback" id="copiar-feedback-${index}"></span>
                </div>
                <pre class="output-python" id="output-${index}"></pre>`;
            bloque.appendChild(ide);
            editorElement = ide.querySelector(".editor-python");
            editor = ace.edit(`editor-${index}`);
            editor.setTheme("ace/theme/chrome");
            editor.session.setMode("ace/mode/python");
            editor.setValue(codigoInicial || "# Escribe tu código aquí...");
            editor.clearSelection();
            editor.moveCursorTo(0, 0);
            editor.blur();
            editor.setOptions({ fontSize: "14px", minLines: 2, maxLines: Infinity, autoScrollEditorIntoView: true });

            const salida = ide.querySelector(".output-python");
            const feedback = ide.querySelector(".copiar-feedback");
            ide.querySelector(".ejecutar-btn").addEventListener("click", () => {
                try {
                    if (typeof skulptRunner === "undefined" || typeof skulptRunner.ejecutar !== "function") throw new Error("Ejecutor no disponible");
                    Promise.resolve(skulptRunner.ejecutar(editor.getValue(), salida)).catch(() => {
                        salida.textContent = "El ejecutor de Python no está disponible.";
                    });
                } catch (err) {
                    salida.textContent = "El ejecutor de Python no está disponible.";
                }
            });
            ide.querySelector(".copiar-btn").addEventListener("click", async () => {
                try {
                    await navigator.clipboard.writeText(editor.getValue());
                    feedback.textContent = "Copiado";
                    feedback.style.color = "green";
                    setTimeout(() => { feedback.textContent = ""; }, 1200);
                } catch (err) {
                    alert("No se pudo copiar el código.");
                }
            });
            originales.forEach(nodo => bloque.removeChild(nodo));
        } catch (err) {
            // Ace puede haber asociado una instancia al elemento antes de fallar.
            const parcial = editor || (editorElement && editorElement.env && editorElement.env.editor);
            try { if (parcial && typeof parcial.destroy === "function") parcial.destroy(); } catch (_) { /* conservar el original */ }
            if (ide && ide.parentNode === bloque) bloque.removeChild(ide);
            originales.forEach(nodo => bloque.appendChild(nodo));
            bloque.classList.add("ide-python-fallback");
            console.error("No se pudo iniciar el editor de Python:", err);
        }
    });
}

