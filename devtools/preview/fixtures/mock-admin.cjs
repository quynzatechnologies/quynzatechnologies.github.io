// Sesión y datos administrativos ficticios, aislados y efímeros.
const curriculum = require('./mock-curriculum.cjs');
function createMockAdmin(structures, scenario = {}) {
  let signedIn = false;
  let expiresAt = '';
  const user = { id: 'preview-admin-001', username: 'admin-demo' };
  const courses = new Map(Object.entries(structures).map(([course_id, json_data]) => [course_id, { course_id, json_data, updated_at: null }]));
  let revision = 0;
  let messages = [
    { id: 'demo-1', name: 'Visitante ficticio', email: 'demo@example.test', subject: 'información', message: 'Mensaje de ejemplo para la revisión local.', created_at: '2026-01-01T12:00:00Z', read: false },
    { id: 'demo-2', name: 'Ángela & Tomás', email: 'ejemplo@example.test', subject: 'soporte', message: 'Primera línea con caracteres especiales: ñ, &, < y >.\nSegunda línea de una consulta ficticia.\n\n' + 'Texto largo de ejemplo para revisar el ajuste. '.repeat(35), created_at: '2026-02-03T14:30:00Z', read: true },
    { id: 'demo-3', name: '<img src=x onerror=alert(1)>', email: 'seguridad@example.test', subject: 'otro', message: '<script>alert("solo texto")</script>\n<img src=x onerror=alert(1)>', created_at: '2026-03-10T09:00:00Z', read: false }
  ];
  const views = new Set(['global', 'usuarios', 'lecciones-populares', 'lecciones-abandonadas', 'actividad-hora', 'actividad-dia', 'tiempo-lectura', 'ranking', 'ultima']);
  const reply = (status, data) => ({ status, data });
  function endpoint(url, method) {
    const action = url.searchParams.get('action');
    return (url.pathname === '/api/admin/login' && ((method === 'GET' && action === 'session') || (method === 'POST' && (action === null || action === 'logout')))) ||
      (url.pathname === '/api/admin/courses' && ((method === 'GET' && ['list', 'get'].includes(action)) || method === 'POST')) ||
      (url.pathname === '/api/admin/courses_upload' && method === 'POST') ||
      (url.pathname === '/api/admin/messages/list' && method === 'GET') ||
      (['/api/admin/messages/mark-read', '/api/admin/messages/delete'].includes(url.pathname) && method === 'POST') ||
      (url.pathname === '/api/admin/stats' && method === 'GET' && views.has(url.searchParams.get('view')));
  }
  function handle(url, method, body) {
    if (!endpoint(url, method)) return null;
    if (url.pathname === '/api/admin/login') {
      const action = url.searchParams.get('action');
      if (action === 'logout') { signedIn = false; return reply(200, { local: true, remoteRevoked: true }); }
      if (method === 'POST') {
        if (body?.username !== 'admin-demo' || body?.password !== 'admin-local') return reply(401, { error: 'Credenciales inválidas' });
        signedIn = true; expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
        return reply(200, { success: true, admin: true, username: user.username, expiresAt });
      }
      return signedIn && Date.now() < Date.parse(expiresAt) ? reply(200, { role: 'admin', user, expiresAt }) : reply(401, { error: 'Sesión no disponible' });
    }
    if (!signedIn || Date.now() >= Date.parse(expiresAt)) return reply(401, { error: 'Sesión no disponible' });
    if (url.pathname === '/api/admin/stats') return reply(200, { data: [] });
    if (url.pathname === '/api/admin/messages/list') return reply(200, messages);
    if (url.pathname.startsWith('/api/admin/messages/')) {
      const message = messages.find(row => row.id === body?.id);
      if (!message) return reply(404, { error: 'Mensaje no encontrado' });
      if (url.pathname.endsWith('/delete')) messages = messages.filter(row => row.id !== body.id); else message.read = true;
      return reply(200, { success: true });
    }
    if (method === 'GET') {
      if (scenario.courseReadError) return reply(503, { error: 'Lectura simulada no disponible' });
      if (url.searchParams.get('action') === 'list') return reply(200, { data: [...courses.values()] });
      const row = courses.get(url.searchParams.get('course_id'));
      return row ? reply(200, { data: row }) : reply(404, { code: 'COURSE_NOT_FOUND' });
    }
    const id = body?.course_id, data = body?.json_data;
    if (scenario.courseWriteError) return reply(503, { error: 'Guardado simulado no confirmado' });
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) || !curriculum.valid(data)) return reply(400, { error: 'Datos inválidos' });
    const create = body.action === 'create';
    if (create && courses.has(id)) return reply(409, { code: 'COURSE_ALREADY_EXISTS' });
    if (!create && !courses.has(id)) return reply(404, { code: 'COURSE_NOT_FOUND' });
    if (!create && Object.hasOwn(body, 'expected_updated_at') && body.expected_updated_at !== courses.get(id).updated_at) return reply(409, { code: 'COURSE_CONFLICT' });
    const row = { course_id: id, json_data: JSON.parse(JSON.stringify(data)), updated_at: new Date(Date.UTC(2026, 0, 1) + ++revision * 1000).toISOString() }; courses.set(id, row);
    structures[id] = row.json_data;
    return reply(create ? 201 : 200, { data: [row] });
  }
  return { endpoint, handle };
}
module.exports = { createMockAdmin };
