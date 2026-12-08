// DOM y servicios simulados; no requiere navegador ni red.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createMockApi, backendOrigin } = require('../devtools/preview/fixtures/mock-api.cjs');
const { scenarios } = require('../devtools/preview/fixtures/mock-scenarios.cjs');
const root = path.resolve(__dirname, '../src/frontend');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('portal-academico/index.html');
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const identity = { ok: true, user: { id: 'u', username: 'alumno' }, courseIds: ['iot'], expiresAt: '2099-01-01T00:00:00Z', generation: 'g1' };
const event = { preventDefault() {} };

function environment(options = {}) {
  const ids = ['portal-login', 'portal-username', 'portal-password', 'portal-register', 'portal-register-course', 'portal-register-code', 'portal-register-username', 'portal-register-password', 'portal-register-confirm', 'portal-show-register', 'portal-show-login', 'portal-legacy', 'portal-courses', 'portal-course-intro', 'portal-empty', 'portal-status', 'portal-retry', 'portal-logout', 'portal-login-layout', 'dashboard-title', 'academic-header', 'portal-public-header', 'portal-public-footer'];
  let focused = null;
  const nodes = Object.fromEntries(ids.map(id => [id, { id, hidden: false, disabled: false, value: '', textContent: '', handlers: {},
    addEventListener(n, fn) { this.handlers[n] = fn; }, setAttribute(n, value) { this[n] = value; }, focus() { focused = id; } }]));
  const loginButton = {}, registerButton = {};
  nodes['portal-login'].querySelector = () => loginButton;
  nodes['portal-register'].querySelector = () => registerButton;
  const cards = ['logica', 'micropython', 'iot'].map(course => ({ dataset: { course }, hidden: true }));
  nodes['portal-courses'].querySelectorAll = () => cards;
  const listeners = {}, calls = [];
  const document = { hidden: false, getElementById: id => nodes[id], addEventListener() {} };
  const window = { addEventListener(n, fn) { listeners[n] = fn; }, setTimeout() {}, clearTimeout() {}, location: { reload() {} },
    QuynzaAcademicDashboard: { create() { return { start() {}, stop() {} }; } },
    QuynzaSession: { isBlocked: () => false, generation: () => ({ ok: true, value: 'g1' }), invalidate: () => calls.push(['invalidate']),
      getSession: async () => { calls.push(['session']); return options.session || { ok: false, type: 'absent' }; },
      login: async (...args) => { calls.push(['login', ...args]); return options.login ? options.login() : { ok: false, type: 'absent' }; },
      block() {}, logout: async () => ({ ok: true, remoteRevoked: true }) } };
  vm.runInNewContext(read('js/api_client.js'), { window });
  window.QuynzaAPI.request = async (url, request) => { calls.push(['request', url, request]); return options.request ? options.request(url, request) : { ok: true, status: 200, data: { message: 'Usuario registrado con éxito' } }; };
  vm.runInNewContext(read('js/academico/portal.js'), { window, document, Date, Number, String, TextEncoder });
  const set = (id, value) => { nodes['portal-register-' + id].value = value; };
  return { nodes, cards, calls, listeners, loginButton, registerButton, focused: () => focused, set,
    open() { nodes['portal-show-register'].handlers.click(); },
    fill(course = 'logica', code = 'codigo', user = 'nuevo', password = 'clave-local-123') { set('course', course); set('code', code); set('username', user); set('password', password); set('confirm', password); },
    submit() { return nodes['portal-register'].handlers.submit(event); } };
}

test('estructura accesible, selección explícita y rutas compatibles', () => {
  for (const id of ['course', 'code', 'username', 'password', 'confirm']) assert.match(html, new RegExp(`<label for="portal-register-${id}">`));
  assert.match(html, /<option value="">Selecciona un curso<\/option>/);
  assert.match(html, /id="portal-register-course"[^>]*aria-describedby="portal-course-help"/);
  assert.match(html, /id="portal-course-help"[^>]*>Selecciona uno de los cursos compatibles con tu código; se habilitarán todos los cursos incluidos con tu producto\./);
  assert.deepEqual([...html.matchAll(/<option value="([^"]*)"/g)].map(m => m[1]), ['', 'logica', 'micropython', 'iot']);
  assert.match(html, /código único de activación[\s\S]*código identificador del equipo/);
  for (const field of ['code', 'username', 'password']) {
    assert.match(html, new RegExp(`id="portal-register-${field}"[^>]*aria-describedby="portal-${field}-help"`));
    assert.match(html, new RegExp(`id="portal-${field}-help"`));
  }
  assert.match(html, /id="portal-register-confirm"[^>]*autocomplete="new-password"/);
  assert.doesNotMatch(html, /jquery|bootstrap/i);
  for (const course of ['logica', 'micropython', 'iot']) {
    assert.ok(fs.existsSync(path.join(root, `products/curso_${course}/login.html`)));
    assert.ok(html.includes(`/products/curso_${course}/contenido/`));
  }
});

test('alternancia, foco y limpieza al volver', async () => {
  const e = environment(); await flush();
  e.nodes['portal-password'].value = 'anterior'; e.open();
  assert.equal(e.nodes['portal-login'].hidden, true); assert.equal(e.nodes['portal-register'].hidden, false);
  assert.equal(e.nodes['portal-password'].value, ''); assert.equal(e.focused(), 'portal-register-course');
  e.fill(); e.nodes['portal-show-login'].handlers.click();
  assert.equal(e.nodes['portal-register'].hidden, true); assert.equal(e.nodes['portal-login'].hidden, false);
  assert.equal(e.nodes['portal-register-password'].value, ''); assert.equal(e.nodes['portal-register-confirm'].value, '');
  assert.equal(e.focused(), 'portal-username');
});

test('selecciones compatibles usan el contrato y habilitan los derechos del producto', async () => {
  const cases = [
    ['QZDEMA2345', 'logica', ['logica']],
    ['QZDEMB2345', 'micropython', ['micropython', 'iot']],
    ['QZDEMB2345', 'iot', ['micropython', 'iot']],
    ['QZDEMC2345', 'micropython', ['micropython', 'iot']],
    ['QZDEMC2345', 'iot', ['micropython', 'iot']]
  ];
  for (const [code, course, expected] of cases) {
    const api = createMockApi(scenarios['sin-sesion'], root);
    const e = environment({ request: (url, options) => {
      const result = api.handle(new URL(backendOrigin + '/api' + url), options.method, JSON.parse(options.body));
      return { ok: result.status === 200, ...result };
    } });
    await flush(); e.open(); e.fill(course, code, 'alumno-' + course); await e.submit();
    const [, url, request] = e.calls.find(c => c[0] === 'request');
    assert.equal(url, '/register'); assert.equal(request.method, 'POST'); assert.equal(request.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(request.body), { code, username: 'alumno-' + course, password: 'clave-local-123', course_id: course });
    assert.equal(api.handle(new URL(backendOrigin + '/api/login?action=session'), 'GET').status, 401);
    assert.equal(e.calls.filter(c => c[0] === 'login').length, 0);
    assert.equal(e.nodes['portal-login'].hidden, false); assert.equal(e.nodes['portal-courses'].hidden, true);
    assert.equal(e.nodes['portal-username'].value, 'alumno-' + course); assert.equal(e.nodes['portal-password'].value, '');
    assert.equal(e.nodes['portal-register-password'].value, ''); assert.equal(e.nodes['portal-register-confirm'].value, '');
    assert.match(e.nodes['portal-status'].textContent, /éxito/); assert.equal(e.focused(), 'portal-status');
    assert.equal(api.handle(new URL(backendOrigin + '/api/login'), 'POST', { username: 'alumno-' + course, password: 'clave-local-123' }).status, 200);
    assert.deepEqual(api.handle(new URL(backendOrigin + '/api/login?action=session'), 'GET').data.courseIds, expected);
  }
});

test('validaciones locales y medición UTF-8 sin modificar entradas', async () => {
  for (const [field, value] of [['course', ''], ['course', 'otro'], ['code', ''], ['code', '  '], ['code', '\u00a0'], ['username', ''], ['username', '  '], ['username', '\u00a0'], ['password', ''], ['password', '       '], ['password', '\u00a0'.repeat(4)], ['password', '1234567'], ['password', 'é'.repeat(37)], ['confirm', 'distinta']]) {
    const e = environment(); await flush(); e.open(); e.fill(); e.set(field, value); await e.submit();
    assert.equal(e.calls.filter(c => c[0] === 'request').length, 0, field); assert.equal(e.focused(), 'portal-status');
  }
  const e = environment(); await flush(); e.open(); e.fill('iot', ' código ', ' usuario ', 'é'.repeat(36)); await e.submit();
  const body = JSON.parse(e.calls.find(c => c[0] === 'request')[2].body);
  assert.equal(body.code, ' código '); assert.equal(body.username, ' usuario '); assert.equal(body.password, 'é'.repeat(36));
});

test('límites UTF-8 inclusivos para cada campo sin transformar el envío', async () => {
  const cases = [
    ['code', 'a'.repeat(256), true], ['code', 'a'.repeat(257), false],
    ['code', 'é'.repeat(128), true], ['code', 'é'.repeat(128) + 'a', false],
    ['username', 'a'.repeat(128), true], ['username', 'a'.repeat(129), false],
    ['username', '😀'.repeat(32), true], ['username', '😀'.repeat(32) + 'a', false],
    ['password', 'a'.repeat(7), false], ['password', 'a'.repeat(8), true],
    ['password', 'a'.repeat(72), true], ['password', 'a'.repeat(73), false],
    ['password', 'é'.repeat(3) + 'a', false], ['password', 'é'.repeat(4), true],
    ['password', '😀'.repeat(18), true], ['password', '😀'.repeat(18) + 'a', false]
  ];
  for (const [field, value, accepted] of cases) {
    const e = environment(); await flush(); e.open(); e.fill(); e.set(field, value);
    if (field === 'password') e.set('confirm', value);
    await e.submit();
    const request = e.calls.find(c => c[0] === 'request');
    assert.equal(Boolean(request), accepted, `${field}: ${value.length} caracteres`);
    if (accepted) assert.equal(JSON.parse(request[2].body)[field === 'username' ? 'username' : field], value);
    else assert.equal(e.focused(), 'portal-status');
  }
});

test('rechaza cada carácter de control en los tres campos antes de enviar', async () => {
  for (const field of ['code', 'username', 'password']) {
    for (const point of [...Array(32).keys(), 127]) {
      const e = environment(); await flush(); e.open(); e.fill();
      const value = 'abcde' + String.fromCharCode(point) + 'fghij';
      e.set(field, value);
      if (field === 'password') e.set('confirm', value);
      await e.submit();
      assert.equal(e.calls.some(c => c[0] === 'request'), false, `${field}: U+${point.toString(16)}`);
      assert.match(e.nodes['portal-status'].textContent, /control/);
      assert.equal(e.nodes['portal-register-' + field].value, value);
    }
  }
});

test('simulador rechaza códigos inválidos, incompatibles, usados y usuarios duplicados', async () => {
  const api = createMockApi(scenarios['sin-sesion'], root);
  const request = (url, options) => {
    const result = api.handle(new URL(backendOrigin + '/api' + url), options.method, JSON.parse(options.body));
    return { ok: result.status === 200, type: result.status === 200 ? undefined : 'http', ...result };
  };
  async function attempt(course, code, username) {
    const e = environment({ request }); await flush(); e.open(); e.fill(course, code, username); await e.submit(); return e;
  }
  for (const [course, code] of [['logica', 'invalido'], ['iot', 'QZDEMA2345']]) {
    const e = await attempt(course, code, 'nuevo'); assert.match(e.nodes['portal-status'].textContent, /no son válidos/);
  }
  const duplicate = await attempt('logica', 'QZDEMA2345', 'estudiante-demo');
  assert.match(duplicate.nodes['portal-status'].textContent, /nombre de usuario/);
  const success = await attempt('logica', 'QZDEMA2345', 'nuevo'); assert.match(success.nodes['portal-status'].textContent, /éxito/);
  const used = await attempt('logica', 'QZDEMA2345', 'otro'); assert.match(used.nodes['portal-status'].textContent, /no son válidos/);
  for (const [code, course] of [['QZDEMB2345', 'micropython'], ['QZDEMC2345', 'iot']]) {
    const incompatible = await attempt('logica', code, 'alumno-' + course);
    assert.match(incompatible.nodes['portal-status'].textContent, /no son válidos/);
    const compatible = await attempt(course, code, 'alumno-' + course);
    assert.match(compatible.nodes['portal-status'].textContent, /éxito/);
  }
});

test('errores conocidos, inciertos y respuestas no confirmadas conservan mensajes seguros', async () => {
  const cases = [
    [{ ok: false, type: 'http', status: 400, data: { error: 'Código inválido o incompatible' } }, /inválido, ya fue utilizado o no corresponde/],
    [{ ok: false, type: 'http', status: 400, data: { error: 'Datos inválidos' } }, /datos de registro no son válidos/],
    [{ ok: false, type: 'http', status: 409 }, /nombre de usuario/], [{ ok: false, type: 'http', status: 429 }, /Demasiados intentos/],
    ...['network', 'timeout', 'unexpected'].map(type => [{ ok: false, type }, /podría haberse creado/]),
    [{ ok: false, type: 'http', status: 503 }, /podría haberse creado/],
    [{ ok: false, type: 'http', status: 408 }, /podría haberse creado/],
    [{ ok: true, status: 201, data: { message: 'Usuario registrado con éxito' } }, /podría haberse creado/],
    [{ ok: true, status: 200, data: { message: 'secreto' } }, /podría haberse creado/]
  ];
  for (const [result, expected] of cases) {
    const e = environment({ request: () => result }); await flush(); e.open(); e.fill(); await e.submit();
    assert.match(e.nodes['portal-status'].textContent, expected); assert.doesNotMatch(e.nodes['portal-status'].textContent, /secreto/);
    assert.equal(e.nodes['portal-register'].hidden, false); assert.equal(e.nodes['portal-register-password'].value, ''); assert.equal(e.nodes['portal-register-confirm'].value, '');
  }
});

test('operaciones simultáneas, respuestas obsoletas y cambios de sesión', async () => {
  const pending = deferred(), e = environment({ request: () => pending.promise }); await flush(); e.open(); e.fill();
  const first = e.submit(); await e.submit(); await e.nodes['portal-login'].handlers.submit(event);
  assert.equal(e.calls.filter(c => c[0] === 'request').length, 1); assert.equal(e.calls.filter(c => c[0] === 'login').length, 0);
  assert.equal(e.registerButton.disabled, true); assert.equal(e.loginButton.disabled, true); assert.equal(e.nodes['portal-show-login'].disabled, true);
  e.listeners.storage({ key: 'quynza-session-generation-student', oldValue: 'g1', newValue: 'g2' });
  const message = e.nodes['portal-status'].textContent;
  pending.resolve({ ok: true, status: 200, data: { message: 'Usuario registrado con éxito' } }); await first;
  assert.equal(e.nodes['portal-status'].textContent, message); assert.equal(e.nodes['portal-login'].hidden, false);
  assert.equal(e.nodes['portal-register-password'].value, ''); assert.equal(e.registerButton.disabled, false);
  assert.ok(e.calls.some(c => c[0] === 'invalidate'));
  const login = deferred(), other = environment({ login: () => login.promise }); await flush();
  const active = other.nodes['portal-login'].handlers.submit(event); other.open(); await other.submit();
  assert.equal(other.calls.filter(c => c[0] === 'request').length, 0); login.resolve({ ok: false, type: 'network' }); await active;
});

test('sesión válida mantiene dashboard y oculta los accesos', async () => {
  const e = environment({ session: identity }); await flush();
  assert.equal(e.nodes['portal-courses'].hidden, false); assert.equal(e.nodes['portal-login-layout'].hidden, true);
  assert.equal(e.nodes['portal-register'].hidden, true); assert.equal(e.nodes['portal-legacy'].hidden, true);
  assert.deepEqual(e.cards.filter(c => !c.hidden).map(c => c.dataset.course), ['iot']);
  e.open(); assert.equal(e.nodes['portal-register'].hidden, true);
});
