/**
 * ============================================================
 *  progreso_state.js
 *  Lógica interna del progreso por curso (front-end)
 * ============================================================
 *
 *   Este módulo:
 *     - Usa ProgresoAPI para leer/escribir en backend
 *     - Mantiene estado local por curso
 *     - Mezcla datos locales + remotos
 *     - Expone funciones:
 *
 *       ProgresoState.init(courseId, estructuraJSON)
 *       ProgresoState.onLessonChange(courseId, lessonId)
 *       ProgresoState.marcarComoCompletado(courseId, lessonId)
 *       ProgresoState.getState(courseId)
 *
 *   No modifica la UI. Eso irá aparte si quieres.
 *
 * ============================================================
 */

(function (window) {
  "use strict";

  const LOCAL_KEY_PREFIX = "progreso_local_v2:";
  const initializing = {};
  function identity() {
    const g = window.QuynzaAuthGuard;
    const i = g && g.isAuthorized() && g.identity();
    return i && i.role === "student" && typeof i.user?.id === "string" && i.user.id ? i : null;
  }
  function current(st) { return !!st && identity() === st.identity && state[st.courseId] === st; }

  /**
   * Estructura interna por curso:
   * state[courseId] = {
   *   ready: false,
   *   ultima_leccion: "mod1.sec1...",
   *   completadas: Set([...]),
   *   registros: {},
   *   allLessons: [...], // Extraído del JSON
   * }
   */
  const state = {};

  // ----------------------------------------------------------
  // Helpers
  // ----------------------------------------------------------
  function getLocalKey(courseId, id) {
    return LOCAL_KEY_PREFIX + encodeURIComponent(id) + ":" + encodeURIComponent(courseId);
  }

  let localReadFailed = false;

  function loadLocal(courseId, id) {
    try {
      const raw = localStorage.getItem(getLocalKey(courseId, id));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      localReadFailed = true;
      return null;
    }
  }

  function saveLocal(courseId, st) {
    if (!current(st)) return;
    const minimal = {
      ultima_leccion: st.ultima_leccion,
      completadas: [...st.completadas],
      registros: st.registros,
    };
    try {
      localStorage.setItem(getLocalKey(courseId, st.identity.user.id), JSON.stringify(minimal));
    } catch (_) {
      st.localStorageFailed = true;
      showNotice(st);
    }
  }

  function extractAllLessonsFromJSON(estructura) {
    const result = [];

    function collect(node) {
      if (node.archivo) result.push(node.id);
      if (node.items) node.items.forEach(collect);
    }

    estructura.forEach(collect);
    return result;
  }

  // ----------------------------------------------------------
  // Mezclar progreso local + remoto
  // ----------------------------------------------------------
  function mergeProgress(remote, local, allLessons) {
    const completadas = new Set();

    if (Array.isArray(local?.completadas)) {
      local.completadas.forEach((x) => completadas.add(x));
    }
    if (Array.isArray(remote?.completadas)) {
      remote.completadas.forEach((x) => completadas.add(x));
    }

    const registros = {};
    if (local?.registros) Object.assign(registros, local.registros);
    if (Array.isArray(remote?.registros)) remote.registros.forEach(row => { registros[row.leccion_id] = row; });

    const ultima_leccion = remote?.ultima_leccion || local?.ultima_leccion || null;

    return {
      ultima_leccion,
      completadas,
      registros,
      allLessons,
    };
  }

  // ----------------------------------------------------------
  // Inicializar estado del curso
  // ----------------------------------------------------------
  async function init(courseId, estructuraJSON) {
    const session = identity();
    if (!session) return null;
    const token = {};
    initializing[courseId] = token;
    delete state[courseId];
    const allLessons = extractAllLessonsFromJSON(estructuraJSON);
    localReadFailed = false;
    const local = loadLocal(courseId, session.user.id);
    const storageFailed = localReadFailed;
    if (identity() !== session || initializing[courseId] !== token) return null;
    let remote = null;
    let readFailed = false;
    try {
      const res = await ProgresoAPI.obtenerProgreso(courseId);
      if (res.ok) remote = res.data;
      else readFailed = true;
    } catch (_) { readFailed = true; }
    if (identity() !== session || initializing[courseId] !== token) return null;

    const merged = mergeProgress(remote, local, allLessons);

    state[courseId] = {
      ready: true,
      identity: session,
      courseId,
      remoteReadFailed: readFailed,
      syncUnconfirmed: readFailed,
      localStorageFailed: storageFailed,
      loggedIn: true,
      ultima_leccion: merged.ultima_leccion,
      completadas: merged.completadas,
      registros: merged.registros,
      allLessons: merged.allLessons,
    };

    saveLocal(courseId, state[courseId]);
    showNotice(state[courseId]);

    return state[courseId];
  }

  // ----------------------------------------------------------
  // Registrar cambio de lección
  // ----------------------------------------------------------
  async function onLessonChange(courseId, lessonId) {
    const st = state[courseId];
    if (!st?.ready || !current(st)) return;

    st.ultima_leccion = lessonId;

    if (!st.registros[lessonId]) {
      st.registros[lessonId] = {
        leccion_id: lessonId,
        ultima_visita: new Date().toISOString(),
        completado: false,
        tiempo_lectura_seg: 0,
      };
    } else {
      st.registros[lessonId].ultima_visita = new Date().toISOString();
    }

    saveLocal(courseId, st);

    return sync(courseId, st, {
      leccion_id: lessonId,
      completado: st.registros[lessonId].completado,
      ultima_visita: st.registros[lessonId].ultima_visita,
      tiempo_lectura_seg: st.registros[lessonId].tiempo_lectura_seg,
    });
  }

  // ----------------------------------------------------------
  // Marcar completado
  // ----------------------------------------------------------
  async function marcarComoCompletado(courseId, lessonId) {
    const st = state[courseId];
    if (!st?.ready || !current(st)) return;

    st.completadas.add(lessonId);

    if (!st.registros[lessonId]) {
      st.registros[lessonId] = {
        leccion_id: lessonId,
        ultima_visita: new Date().toISOString(),
        completado: true,
        tiempo_lectura_seg: 0,
      };
    } else {
      st.registros[lessonId].completado = true;
      st.registros[lessonId].ultima_visita = new Date().toISOString();
    }

    saveLocal(courseId, st);

    return sync(courseId, st, {
      leccion_id: lessonId, completado: true,
      ultima_visita: st.registros[lessonId].ultima_visita,
      tiempo_lectura_seg: st.registros[lessonId].tiempo_lectura_seg,
    });
  }

  function getState(courseId) {
    const st = state[courseId];
    return current(st) ? st : null;
  }

  async function toggleCompletado(courseId, lessonId) {
    const st = state[courseId];
    if (!st?.ready || !current(st)) return;

    const isCompleted = st.completadas.has(lessonId);

    if (isCompleted) {
        // Quitar completado
        st.completadas.delete(lessonId);
        if (!st.registros[lessonId]) {
            st.registros[lessonId] = { leccion_id: lessonId, ultima_visita: new Date().toISOString(), tiempo_lectura_seg: 0 };
        }
        st.registros[lessonId].completado = false;
    } else {
        // Marcar completado
        st.completadas.add(lessonId);

        if (!st.registros[lessonId]) {
            st.registros[lessonId] = {
                leccion_id: lessonId,
                ultima_visita: new Date().toISOString(),
                completado: true,
                tiempo_lectura_seg: 0,
            };
        } else {
            st.registros[lessonId].completado = true;
            st.registros[lessonId].ultima_visita = new Date().toISOString();
        }
    }

    saveLocal(courseId, st);

    return sync(courseId, st, {
      leccion_id: lessonId, completado: !isCompleted,
      ultima_visita: st.registros[lessonId].ultima_visita,
      tiempo_lectura_seg: st.registros[lessonId].tiempo_lectura_seg,
    });
}

  function showNotice(st) {
    if (!st.syncUnconfirmed && !st.localStorageFailed) return;
    const container = document.getElementById("content-curso");
    if (!container) return;
    let notice = document.getElementById("progreso-aviso");
    if (!notice) {
      notice = document.createElement("p");
      notice.id = "progreso-aviso";
      notice.className = "alert alert-warning";
      notice.setAttribute("role", "status");
      container.insertBefore(notice, document.getElementById("content"));
    }
    if (st.localStorageFailed) {
      notice.textContent = "No se pudo acceder al almacenamiento de este navegador. No está garantizado que tus cambios se conserven aquí." +
        (st.syncUnconfirmed ? " La sincronización con el servidor tampoco está confirmada." : "");
    } else {
      notice.textContent = "El servicio de progreso no está disponible temporalmente. Puedes continuar estudiando. Tus cambios se conservarán en este navegador, pero su sincronización con el servidor no está confirmada.";
    }
  }

  async function sync(courseId, st, payload) {
    if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
    if (st.remoteReadFailed) return { ok: false, reason: "READ_FAILED" };
    let result;
    try { result = await ProgresoAPI.guardarProgreso(courseId, payload); }
    catch (_) { result = { ok: false, reason: "NETWORK_ERROR" }; }
    if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
    if (!result.ok && result.reason !== "NO_USER") {
      st.syncUnconfirmed = true;
      showNotice(st);
    }
    return result;
  }

  // ----------------------------------------------------------
  // Exponer API
  // ----------------------------------------------------------
  window.ProgresoState = {
    init,
    onLessonChange,
    marcarComoCompletado,
    toggleCompletado,
    getState,
  };
})(window);
