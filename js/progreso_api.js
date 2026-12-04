(function (window) {
  "use strict";
  const TIMEOUT = 5000;
  function identity() {
    const guard = window.QuynzaAuthGuard;
    const value = guard && guard.isAuthorized() && guard.identity();
    return value && value.role === "student" && typeof value.user?.id === "string" && value.user.id ? value : null;
  }
  function isLoggedIn() { return !!identity(); }
  function getUserId() { return identity()?.user.id || null; }
  function getUsername() { return identity()?.user.username || null; }
  function failure(result) {
    const reasons = { blocked: "SESSION_ERROR", superseded: "SESSION_ERROR", busy: "CONCURRENCY_ERROR", "locks-unavailable": "CONCURRENCY_ERROR", storage: "SESSION_ERROR", http: "HTTP_ERROR", network: "NETWORK_ERROR", timeout: "TIMEOUT", unexpected: "UNEXPECTED_RESPONSE" };
    return { ok: false, reason: result.status === 401 || result.status === 403 ? "SESSION_ERROR" : result.type === "unexpected" && result.status >= 400 ? "HTTP_ERROR" : (reasons[result.type] || "UNEXPECTED_RESPONSE"), status: result.status };
  }
  async function request(path, options, current) {
    let result;
    try { result = await window.QuynzaAuthGuard.request(path, options); }
    catch (_) { result = { ok: false, type: "network" }; }
    if (identity() !== current) return { ok: false, reason: "SESSION_ERROR" };
    return result.ok ? result : failure(result);
  }
  async function obtenerProgreso(courseId) {
    const current = identity();
    if (!current || !window.QuynzaAuthGuard.hasCourseAccess(courseId)) return { ok: false, reason: "NO_USER" };
    const result = await request('/progreso?action=obtener&course_id=' + encodeURIComponent(courseId) + '&user_id=' + encodeURIComponent(current.user.id),
      { method: 'GET', headers: { 'Content-Type': 'application/json' }, timeout: TIMEOUT }, current);
    if (!result.ok) return result;
    const data = result.data;
    if (!data || !Array.isArray(data.completadas) || !data.completadas.every(x => typeof x === 'string') ||
        !Array.isArray(data.registros) || !data.registros.every(x => x && typeof x === 'object' && !Array.isArray(x) && typeof x.leccion_id === 'string' && x.leccion_id.trim() && typeof x.completado === 'boolean' && x.user_id === current.user.id) ||
        !(data.ultima_leccion === null || typeof data.ultima_leccion === 'string'))
      return { ok: false, reason: 'UNEXPECTED_RESPONSE', status: result.status };
    return { ok: true, reason: 'OK', data: { ultima_leccion: data.ultima_leccion, completadas: data.completadas, registros: data.registros } };
  }
  async function guardarProgreso(courseId, payload) {
    const current = identity();
    if (!current || !window.QuynzaAuthGuard.hasCourseAccess(courseId)) return { ok: false, reason: 'NO_USER' };
    const body = { user_id: current.user.id, course_id: courseId, leccion_id: payload.leccion_id,
      completado: typeof payload.completado === 'boolean' ? payload.completado : false,
      ultima_visita: payload.ultima_visita || new Date().toISOString(),
      tiempo_lectura_seg: typeof payload.tiempo_lectura_seg === 'number' ? payload.tiempo_lectura_seg : 0 };
    const result = await request('/progreso?action=guardar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), timeout: TIMEOUT }, current);
    if (!result.ok) return result;
    const data = result.data;
    if (!data || data.message !== 'Progreso guardado' || !Array.isArray(data.data) || data.data.length !== 1 ||
        !data.data[0] || data.data[0].user_id !== current.user.id || data.data[0].leccion_id !== body.leccion_id ||
        data.data[0].completado !== body.completado)
      return { ok: false, reason: 'UNEXPECTED_RESPONSE', status: result.status };
    return { ok: true, reason: 'OK', data };
  }
  window.ProgresoAPI = { isLoggedIn, getUserId, getUsername, obtenerProgreso, guardarProgreso };
})(window);
