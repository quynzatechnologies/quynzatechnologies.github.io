const fs = require('node:fs');
const path = require('node:path');
const { user } = require('./mock-scenarios.cjs');
const { createMockSession } = require('./mock-session.cjs');
const { createMockAdmin } = require('./mock-admin.cjs');
const curriculum = require('./mock-curriculum.cjs');

const backendOrigin = 'https://api.quynza.co';
const courseIds = ['logica', 'micropython', 'iot'];

function createMockApi(scenario, frontendRoot) {
  const session = createMockSession(scenario);
  const structures = Object.fromEntries(courseIds.map(id => [id, JSON.parse(fs.readFileSync(
    path.join(frontendRoot, 'products', `curso_${id}`, 'contenido', `curso_${id}.json`), 'utf8'))]));
  if (scenario.availability) {
    const nodes = structures.logica.estructura;
    const module = nodes.find(node => Array.isArray(node.items) && node.items.length);
    if (module) { module.enabled = false; module.items[0].enabled = true; }
    nodes.find(node => node.id === 'inicio').enabled = false;
  }
  const rowsByUser = new Map();
  const rowsFor = userId => {
    if (!rowsByUser.has(userId)) rowsByUser.set(userId, Object.fromEntries(courseIds.map(id => [id, new Map()])));
    return rowsByUser.get(userId);
  };
  const demoRows = rowsFor(scenario.admin ? '9007199254740993' : user.id);
  if (scenario.partial || scenario.availability) {
    for (const id of ['logica', 'micropython']) {
      // "inicio" existe en las tres estructuras locales y es una lección real.
      demoRows[id].set('inicio', { user_id: scenario.admin ? '9007199254740993' : user.id, leccion_id: 'inicio', completado: true,
        fecha_completado: '2026-01-01T12:00:00Z', ultima_visita: '2026-01-01T12:00:00Z', tiempo_lectura_seg: 120 });
    }
  }
  const admin = scenario.admin ? createMockAdmin(structures, scenario, session, rowsFor) : null;
  const response = (status, data) => ({ status, data });
  function endpoint(url, method) {
    const action = url.searchParams.get('action');
    if (admin && admin.endpoint(url, method)) return true;
    return (url.pathname === '/api/register' && ['POST', 'GET'].includes(method)) ||
      (url.pathname === '/api/login' && ((method === 'GET' && action === 'session') ||
      (method === 'POST' && (action === null || action === 'logout')))) ||
      (url.pathname === '/api/admin/courses' && method === 'GET' && action === 'academic-get') ||
      (url.pathname === '/api/progreso' && ((method === 'GET' && action === 'obtener') || (method === 'POST' && action === 'guardar')));
  }
  function handle(url, method, body, headers = { 'content-type': 'application/json' }) {
    if (!endpoint(url, method)) return null;
    if (scenario.unavailable) return { unavailable: true };
    if (admin && admin.endpoint(url, method)) return admin.handle(url, method, body);
    if (url.pathname === '/api/register') {
      const actions = url.searchParams.getAll('action');
      if (actions.length && (actions.length !== 1 || actions[0] !== 'activate' ||
          [...url.searchParams.keys()].some(key => key !== 'action')))
        return response(400, { error: 'Acción inválida' });
      if (method !== 'POST') return response(405, { error: 'Método no permitido' });
      if (!actions.length) return session.register(body);
      if (!session.isAuthenticated()) return response(401, { error: 'Sesión inválida' });
      if (typeof headers['content-type'] !== 'string' ||
          !/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i.test(headers['content-type']))
        return response(415, { error: 'Se requiere JSON' });
      if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'code'))
        return response(400, { error: 'Entrada inválida' });
      if (typeof body.code !== 'string' || !body.code.trim() || Buffer.byteLength(body.code, 'utf8') > 256 || /[\u0000-\u001f\u007f]/.test(body.code))
        return response(400, { error: 'Código de activación inválido', code: 'INVALID_ACTIVATION_CODE' });
      if (scenario.activation === 'rate-limit')
        return { status: 429, data: { error: 'Demasiados intentos' }, headers: { 'retry-after': '60' } };
      return session.activate(body.code, scenario.activation);
    }
    if (url.pathname === '/api/login') {
      const action = url.searchParams.get('action');
      if (action === 'logout') return response(200, session.logout());
      if (method === 'POST') {
        const loggedIn = session.login(body);
        return loggedIn ? response(200, loggedIn) : response(401, { error: 'Usuario o contraseña inválidos' });
      }
      return session.isAuthenticated() ? response(200, session.session()) : response(401, { error: 'Sesión no disponible' });
    }
    if (!session.isAuthenticated()) return response(401, { error: 'Sesión no disponible' });
    const identity = session.identity();
    const rows = rowsFor(identity.user.id);
    const id = method === 'POST' ? body?.course_id : url.searchParams.get('course_id');
    if (!courseIds.includes(id) || !identity.courseIds.includes(id)) return response(403, { error: 'Acceso denegado' });
    if (scenario.unavailableCourse === id && (url.pathname === '/api/admin/courses' || method === 'POST')) return response(409, { error: 'Curso temporalmente no disponible', code: 'COURSE_UNAVAILABLE' });
    if (url.pathname === '/api/admin/courses') return scenario.courseReadError ? response(503, { error: 'Lectura simulada no disponible' }) : response(200, { data: { course_id: id, json_data: structures[id] } });
    if (method === 'GET') {
      if (url.searchParams.get('user_id') !== identity.user.id) return response(403, { error: 'Acceso denegado' });
      const registros = [...rows[id].values()];
      return response(200, { registros, completadas: registros.filter(row => row.completado).map(row => row.leccion_id),
        ultima_leccion: registros.length ? registros[registros.length - 1].leccion_id : null });
    }
    if (!body || body.user_id !== identity.user.id || typeof body.leccion_id !== 'string' || !body.leccion_id.trim() ||
      !['visita', 'estado', undefined].includes(body.modo) ||
      (body.modo !== 'visita' && typeof body.completado !== 'boolean') ||
      typeof body.ultima_visita !== 'string' || !Number.isFinite(Date.parse(body.ultima_visita)) ||
      typeof body.tiempo_lectura_seg !== 'number' || !Number.isFinite(body.tiempo_lectura_seg) || body.tiempo_lectura_seg < 0)
      return response(400, { error: 'Datos inválidos' });
    const available = curriculum.availability(structures[id], body.leccion_id);
    if (available === 'missing') return response(400, { code: 'LESSON_NOT_IN_COURSE' });
    if (available === 'disabled') return response(409, { code: 'LESSON_DISABLED' });
    const previous = rows[id].get(body.leccion_id);
    const completed = body.modo === 'visita' ? (previous?.completado || false) : body.completado;
    const row = { user_id: identity.user.id, leccion_id: body.leccion_id, completado: completed,
      fecha_completado: completed ? (previous?.fecha_completado || body.ultima_visita) : null,
      ultima_visita: body.ultima_visita, tiempo_lectura_seg: body.tiempo_lectura_seg };
    rows[id].set(row.leccion_id, row);
    return response(200, { message: 'Progreso guardado', data: [row] });
  }
  return { endpoint, handle };
}
module.exports = { backendOrigin, createMockApi };
