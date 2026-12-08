// Escenarios con sesión, DOM y API simulados: no se contacta el backend.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('js/academico/dashboard.js');
const courseSource = read('js/course_data.js');
const html = read('portal-academico/index.html');
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const curriculum = { estructura: [{ id: 'inicio', titulo: 'Inicio', archivo: 'inicio.html', items: [{ id: 'uno', titulo: 'Primera', archivo: 'uno.html' }, { id: 'dos', titulo: 'Segunda', archivo: 'dos.html' }] }] };
const row = (id, completed, extra = {}) => ({ user_id: 'u1', leccion_id: id, completado: completed, ...extra });
const progress = (registros = [], ultima_leccion = null) => ({ completadas: registros.filter(r => r.completado).map(r => r.leccion_id), registros, ultima_leccion });
function environment(rights = ['logica'], responder) {
  const session = { role: 'student', user: { id: 'u1', username: 'Estudiante' }, courseIds: rights, expiresAt: '2099-01-01T00:00:00Z', generation: 'g1' };
  let identity = session, generation = 'g1', blocked = false, now = Date.now(), locks = 0;
  class Clock extends Date { static now() { return now; } }
  const calls = [], lost = [], nodes = Object.fromEntries(['dashboard-greeting', 'dashboard-enabled', 'dashboard-in-progress', 'dashboard-completed', 'dashboard-incomplete', 'dashboard-unknown'].map(id => [id, { textContent: '', hidden: false }]));
  const cards = ['logica', 'micropython', 'iot'].map(id => {
    const elements = { '.dashboard__progress': {}, progress: {}, '.dashboard__last': {}, a: {} };
    return { dataset: { course: id }, elements, querySelector: selector => elements[selector] };
  });
  const window = { QuynzaSession: {
    generation: () => ({ ok: true, value: generation }), identity: () => identity, isBlocked: () => blocked,
    async withSharedSession(role, fn) { assert.equal(role, 'student'); assert.equal(locks, 0); locks++; try { return await fn(); } finally { locks--; } }
  }, QuynzaAPI: { async request(url, options) {
    calls.push({ url, options });
    if (responder) return responder(url, options);
    const id = new URL('https://example.test' + url).searchParams.get('course_id');
    return url.startsWith('/admin/') ? { ok: true, status: 200, data: { data: { course_id: id, json_data: curriculum } } } : { ok: true, status: 200, data: progress() };
  } } };
  // Los bloqueos compartidos admiten operaciones paralelas; no se anidan por solicitud.
  window.QuynzaSession.withSharedSession = async (role, fn) => { assert.equal(role, 'student'); return fn(); };
  const document = { getElementById: id => nodes[id] };
  vm.runInNewContext(courseSource, { window });
  vm.runInNewContext(source, { window, document, Date: Clock, Number, String, Map, Set });
  const dashboard = window.QuynzaAcademicDashboard.create(session, cards, reason => { lost.push(reason); dashboard.stop(); });
  return { dashboard, cards, nodes, calls, lost, summarize: window.QuynzaAcademicDashboard.summarize,
    setIdentity: value => { identity = value; }, setGeneration: value => { generation = value; }, setBlocked: value => { blocked = value; }, setNow: value => { now = value; } };
}

test('consulta exclusivamente derechos verificados y presenta cuenta sin cursos', async () => {
  const e = environment(['iot']); e.dashboard.start(); await flush();
  assert.equal(e.calls.length, 2); assert.ok(e.calls.every(c => c.url.includes('course_id=iot')));
  assert.equal(e.nodes['dashboard-enabled'].textContent, '1');
  const empty = environment([]); empty.dashboard.start(); await flush();
  assert.equal(empty.calls.length, 0); assert.equal(empty.nodes['dashboard-enabled'].textContent, '0');
  assert.equal(empty.nodes['dashboard-in-progress'].textContent, '0');
  assert.match(read('js/academico/portal.js'), /result\.courseIds\.includes\(card\.dataset\.course\)/);
});

test('cuenta registros actuales sin duplicar y recupera visita válida', () => {
  const e = environment();
  const result = e.summarize(curriculum, progress([row('uno', true), row('uno', true, { ultima_visita: '2026-01-01T12:00:00Z' }), row('antigua', true), row('dos', false)], 'antigua'), 'u1');
  assert.equal(result.completed, 1); assert.equal(result.total, 3); assert.equal(result.percent, 33); assert.equal(result.last, 'Primera');
  const overwritten = e.summarize(curriculum, progress([row('uno', true), row('uno', false)], 'dos'), 'u1');
  assert.equal(overwritten.completed, 0); assert.equal(overwritten.last, 'Segunda'); assert.equal(overwritten.started, true);
  assert.equal(e.summarize(curriculum, progress([row('uno', true, { user_id: 'otra' })]), 'u1'), null);
  assert.equal(e.summarize(curriculum, { registros: [], completadas: [], ultima_leccion: {} }, 'u1'), null);
  assert.equal(e.summarize({ estructura: [] }, progress(), 'u1'), null);
});

test('indicadores y acciones distinguen cursos completos, parciales y sin progreso', async () => {
  const e = environment(['logica', 'micropython', 'iot'], url => {
    const id = new URL('https://example.test' + url).searchParams.get('course_id');
    if (url.startsWith('/admin/')) return { ok: true, status: 200, data: { data: { course_id: id, json_data: curriculum } } };
    const rows = id === 'logica' ? [row('uno', true)] : id === 'iot' ? ['inicio', 'uno', 'dos'].map(id => row(id, true)) : [];
    return { ok: true, status: 200, data: progress(rows) };
  });
  e.dashboard.start(); await flush();
  assert.equal(e.nodes['dashboard-in-progress'].textContent, '1'); assert.equal(e.nodes['dashboard-completed'].textContent, '1');
  assert.match(e.cards[0].elements['.dashboard__progress'].textContent, /33% · 1 de 3/);
  assert.match(e.cards[0].elements.a.textContent, /Continuar/); assert.match(e.cards[1].elements.a.textContent, /Comenzar/); assert.match(e.cards[2].elements.a.textContent, /Revisar/);
  assert.equal(e.cards[0].elements.progress.value, 33);
});

test('fallos parciales e incompatibilidad no se presentan como cero', async () => {
  const e = environment(['logica', 'iot'], url => {
    const id = new URL('https://example.test' + url).searchParams.get('course_id');
    if (url.startsWith('/admin/')) return { ok: true, status: 200, data: { data: { course_id: id, json_data: curriculum } } };
    return id === 'logica' ? { ok: false, type: 'timeout' } : { ok: true, status: 200, data: progress([row('uno', true)]) };
  });
  e.dashboard.start(); await flush();
  assert.equal(e.cards[0].elements['.dashboard__progress'].textContent, 'Progreso no disponible.');
  assert.equal(e.cards[0].elements.progress.hidden, true); assert.equal(e.nodes['dashboard-in-progress'].textContent, '≥ 1');
  const bad = environment(['iot'], url => url.startsWith('/admin/') ? { ok: true, status: 200, data: { data: { course_id: 'iot', json_data: curriculum } } } : { ok: true, status: 200, data: progress([row('uno', true, { user_id: 'otro' })]) });
  bad.dashboard.start(); await flush(); assert.equal(bad.cards[2].elements['.dashboard__progress'].textContent, 'Progreso no disponible.');
});

test('denegación, acceso no verificable y expiración retiran el contenido', async () => {
  for (const denied of [{ ok: false, status: 403 }, { ok: false, status: 503, data: { code: 'COURSE_ACCESS_UNAVAILABLE' } }, { ok: false, status: 401 }]) {
    const e = environment(['logica'], () => denied); e.dashboard.start(); await flush();
    assert.deepEqual(e.lost, [denied.status === 401 ? 'session' : 'rights']); assert.equal(e.nodes['dashboard-greeting'].textContent, '');
  }
  const expired = environment(); expired.setNow(Date.parse('2100-01-01T00:00:00Z')); expired.dashboard.start(); await flush();
  assert.deepEqual(expired.lost, ['session']); assert.equal(expired.calls.length, 0);
});

test('revocación durante la lectura de progreso retira las tarjetas', async () => {
  const e = environment(['logica'], url => url.startsWith('/admin/')
    ? { ok: true, status: 200, data: { data: { course_id: 'logica', json_data: curriculum } } }
    : { ok: false, status: 403 });
  e.dashboard.start(); await flush();
  assert.equal(e.calls.length, 2); assert.deepEqual(e.lost, ['rights']);
  assert.equal(e.nodes['dashboard-greeting'].textContent, '');
});

test('una visita sin finalizaciones cuenta como curso en progreso', async () => {
  const e = environment(['logica'], url => url.startsWith('/admin/')
    ? { ok: true, status: 200, data: { data: { course_id: 'logica', json_data: curriculum } } }
    : { ok: true, status: 200, data: progress([row('uno', false)]) });
  e.dashboard.start(); await flush();
  assert.equal(e.nodes['dashboard-in-progress'].textContent, '1');
  assert.match(e.cards[0].elements['.dashboard__progress'].textContent, /En progreso · 0%/);
  assert.match(e.cards[0].elements.a.textContent, /Continuar/);
});
test('cambio de identidad, generación o cierre con respuesta pendiente descarta resultados', async () => {
  for (const change of [e => e.setIdentity({ role: 'student', user: { id: 'otra', username: 'Estudiante' }, courseIds: ['logica'], expiresAt: '2099-01-01T00:00:00Z' }), e => e.setGeneration('g2'), e => e.setBlocked(true), e => e.dashboard.stop()]) {
    const pending = deferred(), e = environment(['logica'], () => pending.promise); e.dashboard.start(); change(e);
    pending.resolve({ ok: true, status: 200, data: { data: { course_id: 'logica', json_data: curriculum } } }); await flush();
    assert.equal(e.calls.length, 1); assert.equal(e.cards[0].elements.progress.hidden, true);
    assert.equal(e.nodes['dashboard-greeting'].textContent, '');
  }
});

test('solo lectura, sin persistencia nueva y rutas académicas conservadas', () => {
  assert.doesNotMatch(source, /localStorage|sessionStorage|ProgresoState|\.init\s*\(|method:\s*['"](?:POST|PUT|DELETE)/);
  assert.match(source, /withSharedSession/); assert.match(source, /credentials:\s*"include"/); assert.match(source, /timeout\s*}/);
  for (const id of ['logica', 'micropython', 'iot']) {
    assert.ok(html.includes(`/products/curso_${id}/contenido/`));
    assert.ok(!html.includes(`/products/curso_${id}/login.html`));
    assert.ok(fs.existsSync(path.join(root, `products/curso_${id}/contenido/index.html`)));
  }
  for (const file of ['css/pages/academic-dashboard.css', 'js/academico/dashboard.js']) assert.ok(fs.existsSync(path.join(root, file)));
  assert.match(html, /<progress[^>]*aria-label=/); assert.match(html, /pendientes de sincronización/);
});
