/**
 * ============================================================
 *  progreso_api.js
 *  Capa de acceso al backend de progreso por curso
 * ============================================================
 *
 *  Expone:
 *    - ProgresoAPI.isLoggedIn(courseId)
 *    - ProgresoAPI.getUserId(courseId)
 *    - ProgresoAPI.obtenerProgreso(courseId)
 *    - ProgresoAPI.guardarProgreso(courseId, payload)
 *
 *  courseId: "iot" | "logica" | "micropython"
 *
 *  NOTA: este archivo solo habla con el backend.
 *  La lógica de estado local y cálculo de % irá en progreso_state.js
 * ============================================================
 */

(function (window) {
  "use strict";

  // ------------------------------------------------------------------
  // CONFIGURACIÓN BÁSICA
  // ------------------------------------------------------------------
  const TIMEOUT = 5000;

  // Por si en el futuro quieres cambiar nombres de claves de sesión
  const SESSION_KEYS = {
    iot: {
      logged: "logueado-iot",
      userId: "iot_user_id",
      username: "iot_username",
    },
    logica: {
      logged: "logueado-logica",
      userId: "logica_user_id",
      username: "logica_username",
    },
    micropython: {
      logged: "logueado-micropython",
      userId: "micropython_user_id",
      username: "micropython_username",
    },
  };

  // ------------------------------------------------------------------
  // HELPERS DE SESIÓN
  // ------------------------------------------------------------------
  function isLoggedIn(courseId) {
    const cfg = SESSION_KEYS[courseId];
    if (!cfg) return false;
    return localStorage.getItem(cfg.logged) === "true";
  }

  function getUserId(courseId) {
    const cfg = SESSION_KEYS[courseId];
    if (!cfg) return null;
    return localStorage.getItem(cfg.userId);
  }

  function getUsername(courseId) {
    const cfg = SESSION_KEYS[courseId];
    if (!cfg) return null;
    return localStorage.getItem(cfg.username);
  }

  // ------------------------------------------------------------------
  // LLAMADAS AL BACKEND
  // ------------------------------------------------------------------
  /**
   * Obtener progreso desde el backend.
   *
   * Esperado desde backend (sugerencia):
   *  GET /api/progreso/obtener?course_id=iot&user_id=...
   *
   * Respuesta recomendada:
   *  {
   *    ultima_leccion: "mod1.sec2.sub1" | null,
   *    completadas: ["mod1.sec1.sub1", ...],
   *    registros: [
   *      { leccion_id, completado, fecha_completado, ultima_visita, tiempo_lectura_seg },
   *      ...
   *    ]
   *  }
   */
  async function obtenerProgreso(courseId) {
    const userId = getUserId(courseId);

    // Si no hay usuario identificado para este curso, devolvemos vacío
    if (!userId) {
      return {
        ok: false,
        reason: "NO_USER",
        data: {
          ultima_leccion: null,
          completadas: [],
          registros: [],
        },
      };
    }

    const path = "/progreso?action=obtener&course_id=" + encodeURIComponent(courseId) +
      "&user_id=" + encodeURIComponent(userId);
    const result = await window.QuynzaAPI.request(path, {
      method: "GET", headers: { "Content-Type": "application/json" }, timeout: TIMEOUT
    });
    if (!result.ok) return failure(result);
    const data = result.data;
    if (!Array.isArray(data.completadas) || !data.completadas.every(x => typeof x === "string") ||
        !Array.isArray(data.registros) || !data.registros.every(x => x && typeof x === "object" && !Array.isArray(x) && typeof x.leccion_id === "string") ||
        !(data.ultima_leccion === null || typeof data.ultima_leccion === "string")) {
      return { ok: false, reason: "UNEXPECTED_RESPONSE", status: result.status };
    }
    return { ok: true, reason: "OK", data: {
      ultima_leccion: data.ultima_leccion, completadas: data.completadas, registros: data.registros
    } };
  }

  function failure(result) {
    const reasons = { http: "HTTP_ERROR", network: "NETWORK_ERROR", timeout: "TIMEOUT", unexpected: "UNEXPECTED_RESPONSE" };
    return { ok: false, reason: result.type === "unexpected" && result.status >= 400 ? "HTTP_ERROR" : (reasons[result.type] || "UNEXPECTED_RESPONSE"), status: result.status };
  }

  /**
   * Guardar/actualizar progreso de una lección.
   *
   * Endpoint sugerido en backend:
   *  POST /api/progreso/guardar
   *
   * Body esperado (ejemplo):
   *  {
   *    user_id: "...",
   *    course_id: "iot",
   *    leccion_id: "mod1.sec2.sub1",
   *    completado: true,
   *    ultima_visita: "2025-11-17T10:00:00Z",
   *    tiempo_lectura_seg: 120
   *  }
   *
   * El backend hará upsert (user_id + leccion_id) en la tabla del curso.
   */
  async function guardarProgreso(courseId, payload) {
    const userId = getUserId(courseId);

    if (!userId) {
      // No lanzar error fuerte: simplemente indicamos que no se puede sincronizar
      console.warn(
        "[ProgresoAPI] guardarProgreso llamado sin userId para courseId=" +
          courseId
      );
      return {
        ok: false,
        reason: "NO_USER",
      };
    }

    const body = {
      user_id: userId,
      course_id: courseId,
      leccion_id: payload.leccion_id,
      completado:
        typeof payload.completado === "boolean" ? payload.completado : false,
      ultima_visita:
        payload.ultima_visita ||
        new Date().toISOString(), // por si quieres registrar visita
      tiempo_lectura_seg:
        typeof payload.tiempo_lectura_seg === "number"
          ? payload.tiempo_lectura_seg
          : 0,
    };

    const result = await window.QuynzaAPI.request("/progreso?action=guardar", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), timeout: TIMEOUT
    });
    return result.ok ? { ok: true, reason: "OK", data: result.data } : failure(result);
  }


  window.ProgresoAPI = { isLoggedIn, getUserId, getUsername, obtenerProgreso, guardarProgreso };
})(window);
