// Escenarios aislados: la sesión y el DOM son simulados; no se contacta el backend.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '../src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('portal-academico/index.html');
const source = read('js/academico/portal.js');
const flush = () => new Promise(resolve => setImmediate(resolve));
const session = (courseIds = [], overrides = {}) => ({ ok: true, user: { id: 'test-id', username: 'test-user' }, courseIds, expiresAt: '2099-01-01T00:00:00Z', generation: 'g1', ...overrides });
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }

function environment(options = {}) {
  const listeners = {}, docListeners = {}, calls = [], timers = [];
  function node(id) {
    return { id, hidden: false, disabled: false, value: '', textContent: '', dataset: {}, handlers: {},
      addEventListener(type, fn) { this.handlers[type] = fn; }, setAttribute(name, value) { this[name] = value; }, focus() { this.focused = true; } };
  }
  const ids = ['portal-login', 'portal-username', 'portal-password', 'portal-courses', 'portal-course-intro', 'portal-empty', 'portal-status', 'portal-retry', 'portal-logout', 'portal-login-layout', 'dashboard-title', 'academic-header', 'portal-public-header', 'portal-public-footer'];
  const nodes = Object.fromEntries(ids.map(id => [id, node(id)]));
  for (const id of ['portal-register', 'portal-register-course', 'portal-register-code', 'portal-register-username', 'portal-register-password', 'portal-register-confirm', 'portal-show-register', 'portal-show-login', 'portal-legacy']) nodes[id] = node(id);
  const submit = node('submit');
  const cards = ['logica', 'micropython', 'iot'].map(id => Object.assign(node(id), { dataset: { course: id }, hidden: true }));
  nodes['portal-login'].querySelector = () => submit;
  nodes['portal-register'].querySelector = () => node('register-submit');
  nodes['portal-courses'].querySelectorAll = () => cards;
  let blocked = !!options.blocked, generation = 'g1', now = Date.now();
  class Clock extends Date { static now() { return now; } }
  const api = {
    isBlocked(role) { calls.push(['isBlocked', role]); return blocked; },
    generation(role) { calls.push(['generation', role]); return { ok: true, value: generation }; },
    invalidate(role) { calls.push(['invalidate', role]); },
    block(role) { calls.push(['block', role]); blocked = true; },
    async getSession(role) { calls.push(['getSession', role]); return options.getSession ? options.getSession() : { ok: false, type: 'absent' }; },
    async login(role, credentials) { calls.push(['login', role, credentials]); return options.login ? options.login() : session(); },
    async logout(role) { calls.push(['logout', role]); return options.logout ? options.logout() : { ok: true, remoteRevoked: true }; }
  };
  const document = { hidden: false, getElementById: id => nodes[id], addEventListener(type, fn) { docListeners[type] = fn; } };
  const window = { QuynzaSession: api, QuynzaAcademicDashboard: { create() { return { start() {}, stop() {} }; } }, QuynzaAPI: { errorMessage: result => `error:${result.type}` },
    addEventListener(type, fn) { listeners[type] = fn; }, clearTimeout() {}, setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; }, location: { reload() { calls.push(['reload']); } } };
  vm.runInNewContext(source, { window, document, Date: Clock, Number, String });
  return { nodes, cards, calls, submit, listeners, docListeners, timers, setBlocked: value => { blocked = value; }, setGeneration: value => { generation = value; }, setNow: value => { now = value; } };
}

test('formulario accesible, recursos, destinos y accesos anteriores', () => {
  for (const resource of ['/css/core/tokens.css', '/css/core/base.css', '/css/components/buttons.css', '/css/components/cards.css', '/css/pages/academic-portal.css', '/js/api_client.js', '/js/auth_session.js', '/js/academico/portal.js']) {
    assert.ok(html.includes(resource), resource);
    assert.ok(fs.existsSync(path.join(root, resource.slice(1))), resource);
  }
  assert.match(html, /<label for="portal-username">Usuario<\/label>/);
  assert.match(html, /<label for="portal-password">Contraseña<\/label>/);
  assert.match(html, /autocomplete="username" required/);
  assert.match(html, /autocomplete="current-password" required/);
  assert.match(html, /id="portal-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="portal-login"[^>]*hidden/);
  assert.match(html, /id="portal-courses" hidden/);
  assert.doesNotMatch(html, /jquery|bootstrap|style\.(?:default|sections|navbar)/i);
  assert.match(html, /<form id="portal-register"[^>]*hidden/);
  for (const name of ['logica', 'micropython', 'iot']) {
    for (const dest of [`products/curso_${name}/contenido/index.html`, `products/curso_${name}/login.html`]) assert.ok(fs.existsSync(path.join(root, dest)), dest);
    assert.ok(html.includes(`/products/curso_${name}/contenido/`));
    assert.ok(html.includes(`/products/curso_${name}/login.html`));
  }
  for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.ok(html.includes(`id="${id}"`));
});

test('solo la sesión verificada muestra cursos autorizados; lista vacía y desconocidos', async () => {
  for (const [rights, shown] of [[['logica', 'iot'], ['logica', 'iot']], [[], []], [['unknown'], []]]) {
    const e = environment({ getSession: () => session(rights) });
    await flush();
    assert.equal(e.nodes['portal-courses'].hidden, false);
    assert.deepEqual(e.cards.filter(c => !c.hidden).map(c => c.dataset.course), shown);
    assert.equal(e.nodes['portal-empty'].hidden, rights.length !== 0);
    assert.equal(e.nodes['portal-login'].hidden, true);
    assert.ok(e.calls.filter(c => c.length > 1).every(c => c[1] === 'student'));
  }
});

test('ausencia, bloqueo, indisponibilidad y generación divergente no muestran cursos', async () => {
  for (const options of [{}, { blocked: true }, { getSession: () => ({ ok: false, type: 'network' }) }, { getSession: () => ({ ok: false, type: 'busy' }) }, { getSession: () => ({ ok: false, type: 'locks-unavailable' }) }, { getSession: () => ({ ok: false, type: 'storage' }) }, { getSession: () => session(['iot'], { generation: 'old' }) }, { getSession: () => session(['iot'], { expiresAt: '2000-01-01T00:00:00Z' }) }]) {
    const e = environment(options); await flush();
    assert.equal(e.nodes['portal-courses'].hidden, true);
    assert.equal(e.nodes['portal-login'].hidden, false);
    if (options.blocked) assert.equal(e.calls.some(c => c[0] === 'getSession'), false);
  }
});

test('login confirma identidad y derechos mediante nueva consulta y evita envíos simultáneos', async () => {
  const login = deferred(); let checks = 0;
  const e = environment({ getSession: () => ++checks === 1 ? { ok: false, type: 'absent' } : session(['micropython']), login: () => login.promise });
  await flush();
  e.nodes['portal-username'].value = 'test-user'; e.nodes['portal-password'].value = 'secret';
  const event = { preventDefault() {} };
  const first = e.nodes['portal-login'].handlers.submit(event);
  await e.nodes['portal-login'].handlers.submit(event);
  assert.equal(e.calls.filter(c => c[0] === 'login').length, 1);
  assert.equal(e.submit.disabled, true);
  login.resolve(session(['logica'])); await first;
  assert.deepEqual(e.cards.filter(c => !c.hidden).map(c => c.dataset.course), ['micropython']);
  assert.equal(e.nodes['portal-password'].value, '');
  assert.equal(checks, 2);
});

test('fallos de login, confirmación o identidad no producen vista autenticada', async () => {
  for (const [loginResult, confirmation] of [[{ ok: false, type: 'timeout' }, session(['iot'])], [session(['iot']), { ok: false, type: 'network' }], [session(['iot']), session(['iot'], { user: { id: 'other', username: 'test-user' } })]]) {
    let checks = 0;
    const e = environment({ getSession: () => ++checks === 1 ? { ok: false, type: 'absent' } : confirmation, login: () => loginResult });
    await flush(); await e.nodes['portal-login'].handlers.submit({ preventDefault() {} });
    assert.equal(e.nodes['portal-courses'].hidden, true);
    assert.equal(e.nodes['portal-login'].hidden, false);
  }
});

test('cierre bloquea primero y distingue revocación incierta', async () => {
  for (const [result, expected] of [[{ ok: true, remoteRevoked: true }, 'cerrada'], [{ ok: true, remoteRevoked: null }, 'No se pudo confirmar'], [{ ok: false, type: 'network' }, 'No se pudo confirmar'], [{ ok: false, type: 'busy' }, 'No se pudo confirmar']]) {
    const e = environment({ getSession: () => session(['logica']), logout: () => result }); await flush();
    await e.nodes['portal-logout'].handlers.click();
    assert.ok(e.calls.findIndex(c => c[0] === 'block') < e.calls.findIndex(c => c[0] === 'logout'));
    assert.equal(e.nodes['portal-courses'].hidden, true);
    assert.ok(e.nodes['portal-status'].textContent.includes(expected));
  }
});

test('cierre pendiente oculta cursos e impide un segundo cierre', async () => {
  const pending = deferred();
  const e = environment({ getSession: () => session(['iot']), logout: () => pending.promise }); await flush();
  const first = e.nodes['portal-logout'].handlers.click();
  await e.nodes['portal-logout'].handlers.click();
  assert.equal(e.nodes['portal-courses'].hidden, true);
  assert.equal(e.calls.filter(c => c[0] === 'logout').length, 1);
  pending.resolve({ ok: false, type: 'timeout' }); await first;
  assert.match(e.nodes['portal-status'].textContent, /No se pudo confirmar/);
});

test('cambio entre pestañas descarta respuesta pendiente y oculta derechos', async () => {
  const response = deferred();
  const e = environment({ getSession: () => response.promise });
  e.listeners.storage({ key: 'quynza-session-generation-student', oldValue: 'g1', newValue: 'g2' });
  response.resolve(session(['iot'])); await flush();
  assert.equal(e.nodes['portal-courses'].hidden, true);
  assert.ok(e.calls.some(c => c[0] === 'invalidate'));
});

test('revalida navegación, expiración y restauración de página', async () => {
  const e = environment({ getSession: () => session(['iot']) }); await flush();
  e.setGeneration('other');
  let prevented = false;
  e.nodes['portal-courses'].handlers.click({ target: { closest: () => true }, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(e.nodes['portal-courses'].hidden, true);
  const f = environment({ getSession: () => session(['iot']) }); await flush();
  f.setNow(Date.parse('2100-01-01T00:00:00Z')); f.timers[0].fn();
  assert.equal(f.nodes['portal-courses'].hidden, true);
  f.listeners.pagehide(); f.listeners.pageshow({ persisted: true });
  assert.ok(f.calls.some(c => c[0] === 'reload'));
});
