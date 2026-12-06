(function (window) {
  "use strict";
  const TIMEOUT = 5000;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const validDate = value => typeof value === 'string' && /\d{1,2}:\d{2}/.test(value) && Number.isFinite(Date.parse(value));
  function validRow(row, id, complete = false) {
    return !!row && typeof row === 'object' && !Array.isArray(row) && row.user_id === id &&
      typeof row.leccion_id === 'string' && !!row.leccion_id.trim() && !row.leccion_id.includes('\0') && typeof row.completado === 'boolean' &&
      ['fecha_completado', 'ultima_visita'].every(k => (!complete && !own(row, k)) || (own(row, k) && (row[k] === null || validDate(row[k])))) &&
      ((!complete && !own(row, 'tiempo_lectura_seg')) || (own(row, 'tiempo_lectura_seg') && (row.tiempo_lectura_seg === null || (typeof row.tiempo_lectura_seg === 'number' && Number.isFinite(row.tiempo_lectura_seg) && row.tiempo_lectura_seg >= 0))));
  }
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
        !Array.isArray(data.registros) || !data.registros.every(x => validRow(x, current.user.id)) ||
        !(data.ultima_leccion === null || typeof data.ultima_leccion === 'string'))
      return { ok: false, reason: 'UNEXPECTED_RESPONSE', status: result.status };
    return { ok: true, reason: 'OK', data: { ultima_leccion: data.ultima_leccion, completadas: data.completadas, registros: data.registros } };
  }
  async function guardarProgreso(courseId, payload) {
    const current = identity();
    if (!current || !window.QuynzaAuthGuard.hasCourseAccess(courseId)) return { ok: false, reason: 'NO_USER' };
    const invalid = () => ({ ok: false, reason: 'INVALID_INPUT' });
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
        typeof payload.leccion_id !== 'string' || !payload.leccion_id.trim() || payload.leccion_id.includes('\0') ||
        (own(payload, 'modo') && !['visita', 'estado'].includes(payload.modo)) ||
        (payload.modo === 'visita' && own(payload, 'completado')) ||
        (payload.modo === 'estado' && typeof payload.completado !== 'boolean') ||
        (own(payload, 'completado') && typeof payload.completado !== 'boolean') ||
        (own(payload, 'ultima_visita') && !validDate(payload.ultima_visita)) ||
        (own(payload, 'tiempo_lectura_seg') && (typeof payload.tiempo_lectura_seg !== 'number' || !Number.isFinite(payload.tiempo_lectura_seg) || payload.tiempo_lectura_seg < 0))) return invalid();
    const body = { user_id: current.user.id, course_id: courseId, leccion_id: payload.leccion_id,
      ultima_visita: payload.ultima_visita || new Date().toISOString(),
      tiempo_lectura_seg: typeof payload.tiempo_lectura_seg === 'number' ? payload.tiempo_lectura_seg : 0 };
    if (own(payload, 'modo')) body.modo = payload.modo;
    if (payload.modo !== 'visita') body.completado = payload.completado ?? false;
    const result = await request('/progreso?action=guardar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), timeout: TIMEOUT }, current);
    if (!result.ok) return result;
    if (!window.QuynzaAuthGuard.hasCourseAccess(courseId)) return { ok: false, reason: 'SESSION_ERROR' };
    const data = result.data;
    const row = data?.data?.[0];
    if (!data || data.message !== 'Progreso guardado' || !Array.isArray(data.data) || data.data.length !== 1 ||
        !validRow(row, current.user.id, own(payload, 'modo')) || row.leccion_id !== body.leccion_id ||
        (body.modo !== 'visita' && row.completado !== body.completado))
      return { ok: false, reason: 'UNEXPECTED_RESPONSE', status: result.status };
    return { ok: true, reason: 'OK', data };
  }
  window.ProgresoAPI = { isLoggedIn, getUserId, getUsername, obtenerProgreso, guardarProgreso };
})(window);
