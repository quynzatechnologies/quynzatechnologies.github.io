// DOM, coordinación y API simulados; estas pruebas no necesitan red ni navegador.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createMockApi, backendOrigin } = require('../devtools/preview/fixtures/mock-api.cjs');
const { scenarios, user } = require('../devtools/preview/fixtures/mock-scenarios.cjs');
const root = path.resolve(__dirname, '../src/frontend');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const event = { preventDefault() {} };
function environment(scenario = 'logica', options = {}) {
  const api = createMockApi({ ...scenarios[scenario], ...(options.partial ? { partial: true } : {}) }, root), calls = [], listeners = {}, timers = [];
  const ids = ['portal-login','portal-username','portal-password','portal-register','portal-register-course','portal-register-code','portal-register-username','portal-register-password','portal-register-confirm','portal-show-register','portal-show-login','portal-legacy','portal-courses','portal-course-intro','portal-empty','portal-status','portal-retry','portal-logout','portal-login-layout','dashboard-title','academic-header','portal-public-header','portal-public-footer','activation-open','activation-form','activation-code','activation-status','activation-submit','activation-cancel'];
  let focused, generation = 'g1', blocked = false, verified = null, sessionFailure = null, lockDepth = 0, now = Date.now();
  class Clock extends Date { static now() { return now; } }
  const nodes = Object.fromEntries(ids.map(id => [id, { id, hidden: id === 'activation-form', value: '', textContent: '', handlers: {}, attrs: {}, disabled: false,
    addEventListener(type, fn) { this.handlers[type] = fn; }, setAttribute(k, v) { this.attrs[k] = v; }, focus() { focused = id; } }]));
  nodes['portal-login'].querySelector = nodes['portal-register'].querySelector = () => ({});
  const cards = ['logica','micropython','iot'].map(course => ({ dataset: { course }, hidden: true }));
  nodes['portal-courses'].querySelectorAll = () => cards;
  const document = { hidden: false, getElementById: id => nodes[id], addEventListener(name, fn) { listeners['document:' + name] = fn; } };
  const window = { addEventListener(name, fn) { listeners[name] = fn; }, location: { reload() {} }, clearTimeout() {}, setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    QuynzaAcademicDashboard: { create(session) { calls.push(['dashboard', session]); return { start() {}, stop() { calls.push(['stop']); } }; } },
    QuynzaSession: {
      isBlocked: () => blocked, generation: () => ({ ok: true, value: generation }), identity: () => verified,
      invalidate() { verified = null; calls.push(['invalidate']); }, block() { blocked = true; verified = null; },
      async logout() { api.handle(new URL(backendOrigin + '/api/login?action=logout'), 'POST'); return { ok: true, remoteRevoked: true }; },
      async getSession() {
        assert.equal(lockDepth, 0, 'getSession no debe anidar Web Locks'); calls.push(['session']);
        if (sessionFailure) return sessionFailure;
        const r = api.handle(new URL(backendOrigin + '/api/login?action=session'), 'GET');
        if (r.status !== 200) { verified = null; return { ok: false, type: 'absent', status: r.status }; }
        verified = { ok: true, ...r.data, generation }; return verified;
      },
      async withExclusiveSession(role, fn) { assert.equal(role, 'student'); assert.equal(lockDepth, 0); lockDepth++; try { return await fn(); } finally { lockDepth--; } }
    },
    QuynzaAPI: { errorMessage: () => 'No se pudo comprobar la sesión.', async request(url, request) {
      calls.push(['request', url, request]);
      if (options.respond) return options.respond(url, request, api);
      const r = api.handle(new URL(backendOrigin + '/api' + url), request.method, JSON.parse(request.body));
      return { ok: r.status === 200, type: r.status === 200 ? undefined : 'http', ...r, ...(r.headers ? { retryAfter: Number(r.headers['retry-after']) } : {}) };
    } }
  };
  const context = { window, document, Date: Clock, Number, String, TextEncoder };
  vm.runInNewContext(read('js/academico/activation.js'), context);
  vm.runInNewContext(read('js/academico/portal.js'), context);
  return { nodes, cards, calls, listeners, timers, api, focus: () => focused,
    open: () => nodes['activation-open'].handlers.click(),
    submit: value => { nodes['activation-code'].value = value; return nodes['activation-form'].handlers.submit(event); },
    setFailure: value => { sessionFailure = value; }, setGeneration: value => { generation = value; },
    setNow: value => { now = value; }, setIdentity: value => { verified = value; }, identity: () => verified };
}
const message = e => e.nodes['activation-status'].textContent;
const visible = e => e.cards.filter(c => !c.hidden).map(c => c.dataset.course);
const requests = e => e.calls.filter(c => c[0] === 'request');

test('formulario accesible, cerrado inicialmente y disponible con cero o todos los cursos', async () => {
  const html = read('portal-academico/index.html');
  assert.match(html, /id="activation-form"[^>]*hidden/); assert.match(html, /aria-controls="activation-form"/);
  assert.match(html, /<label for="activation-code">Código de activación<\/label>/); assert.match(html, /id="activation-status" role="status"/);
  for (const scenario of ['sin-cursos', 'tres-cursos']) {
    const e = environment(scenario); await flush(); assert.equal(e.nodes['activation-form'].hidden, true);
    e.open(); assert.equal(e.nodes['activation-form'].hidden, false); assert.equal(e.focus(), 'activation-code');
    e.nodes['activation-cancel'].handlers.click(); assert.equal(e.focus(), 'activation-open'); assert.equal(e.nodes['activation-form'].hidden, true);
  }
  const absent = environment('sin-sesion'); await flush(); absent.open(); assert.equal(absent.nodes['activation-form'].hidden, true);
});

test('simulador concede derechos autoritativos, conserva identidad, cursos y progreso', async () => {
  for (const [scenario, code, expected] of [['sin-cursos','QZDEMA2345',['logica']], ['logica','QZDEMB2345',['logica','micropython','iot']], ['micropython-iot','QZDEMA2345',['logica','micropython','iot']]]) {
    const e = environment(scenario); await flush(); const old = e.identity().user; e.open(); await e.submit(code);
    assert.deepEqual(visible(e), expected); assert.equal(e.identity().user.id, old.id); assert.equal(e.identity().user.username, old.username);
    assert.match(message(e), /Activación confirmada/); assert.equal(e.calls.filter(c => c[0] === 'session').length, 2);
    const [request] = requests(e); assert.equal(request[1], '/register?action=activate'); assert.deepEqual(JSON.parse(request[2].body), { code });
    assert.equal(request[2].credentials, 'include'); assert.equal(request[2].headers['Content-Type'], 'application/json');
  }
  const e = environment('logica', { partial: true }); await flush();
  const url = new URL(backendOrigin + '/api/progreso?action=obtener&course_id=logica&user_id=' + user.id);
  const before = e.api.handle(url, 'GET').data; e.open(); await e.submit('QZDEMB2345'); assert.match(message(e), /Activación confirmada/); assert.deepEqual(e.api.handle(url, 'GET').data, before);
});

test('validación UTF-8, controles y envío exacto sin transformación', async () => {
  for (const value of ['', '   ', '\u00a0', 'a'.repeat(257), 'é'.repeat(128) + 'a', ...[...Array(32).keys(),127].map(n => 'a' + String.fromCharCode(n))]) {
    const e = environment(); await flush(); e.open(); await e.submit(value); assert.equal(requests(e).length, 0, JSON.stringify(value));
  }
  for (const value of ['é'.repeat(128), '😀'.repeat(64), ' código ']) {
    const e = environment(); await flush(); e.open(); await e.submit(value);
    assert.deepEqual(JSON.parse(requests(e)[0][2].body), { code: value });
  }
});

test('código inválido, consumido y sin derechos nuevos', async () => {
  const e = environment('logica'); await flush(); e.open(); await e.submit('invalido'); assert.match(message(e), /no es válido o no está disponible/);
  await e.submit('QZDEMB2345'); await e.submit('QZDEMB2345'); assert.match(message(e), /no es válido o no está disponible/);
  const all = environment('tres-cursos'); await flush(); all.open(); await all.submit('QZDEMA2345'); assert.match(message(all), /no se ha consumido/);
  await all.submit('QZDEMA2345'); assert.match(message(all), /no se ha consumido/);
});

test('429 con y sin intervalo legible, sin reintento automático', async () => {
  for (const retryAfter of [60, undefined]) {
    const e = environment('logica', { respond: () => ({ ok: false, type: 'http', status: 429, retryAfter }) }); await flush(); e.open(); await e.submit('codigo');
    assert.match(message(e), retryAfter ? /60 segundos/ : /más tarde/); assert.equal(e.nodes['activation-submit'].disabled, !!retryAfter);
    if (retryAfter) { await e.submit('otro'); assert.equal(requests(e).length, 1); e.setNow(Date.now() + 61000); e.timers.at(-1).fn(); assert.equal(e.nodes['activation-submit'].disabled, false); }
    assert.equal(requests(e).length, 1);
  }
});

test('esperas extremas no desbordan temporizadores ni se desbloquean antes de tiempo', async () => {
  const start = Date.now(), seconds = 2147484;
  const e = environment('logica', { respond: () => ({ ok: false, type: 'http', status: 429, retryAfter: seconds }) });
  await flush(); e.setNow(start); e.open(); await e.submit('codigo');
  assert.equal(e.timers.at(-1).ms, 2147483647);
  e.setNow(start + 2147483647); e.timers.at(-1).fn();
  assert.equal(e.nodes['activation-submit'].disabled, true);
  assert.equal(e.timers.at(-1).ms, 353);
  await e.submit('otro'); assert.equal(requests(e).length, 1);
  e.setNow(start + seconds * 1000); e.timers.at(-1).fn();
  assert.equal(e.nodes['activation-submit'].disabled, false);
  assert.equal(requests(e).length, 1);

  const extreme = environment('logica', { respond: () => ({ ok: false, type: 'http', status: 429, retryAfter: Math.floor(Number.MAX_SAFE_INTEGER / 1000) }) });
  await flush(); extreme.open(); await extreme.submit('codigo');
  assert.equal(extreme.timers.at(-1).ms, 2147483647);
  extreme.setNow(Number.MAX_SAFE_INTEGER); extreme.timers.at(-1).fn();
  assert.equal(extreme.nodes['activation-submit'].disabled, true);
  assert.equal(extreme.timers.at(-1).ms, 2147483647);
  await extreme.submit('otro'); assert.equal(requests(extreme).length, 1);
});

test('resultado incierto, respuestas malformadas y revalidación fallida', async () => {
  for (const [scenario, pattern, expected] of [['activacion-incierta-con-derechos', /derechos se han actualizado/, 3], ['activacion-incierta-sin-cambios', /sigue sin confirmarse/, 1]]) {
    const e = environment(scenario); await flush(); e.open(); await e.submit('QZDEMB2345'); assert.match(message(e), pattern); assert.equal(visible(e).length, expected); assert.equal(requests(e).length, 1);
  }
  for (const result of [{ ok: true, status: 200, data: { status: 'activated', grantedCount: 0 } }, { ok: true, status: 200, data: { status: 'activated', grantedCount: 1.2 } }, { ok: true, status: 201, data: { status: 'activated', grantedCount: 1 } }, { ok: false, type: 'timeout' }, { ok: false, type: 'network' }, { ok: false, type: 'unexpected', status: 200 }]) {
    const e = environment('logica', { respond: () => result }); await flush(); e.open(); await e.submit('x'); assert.match(message(e), /sigue sin confirmarse/); assert.equal(e.calls.filter(c => c[0] === 'session').length, 2); assert.equal(requests(e).length, 1);
  }
  for (const [response, text] of [[{ ok: true, status: 200, data: { status: 'activated', grantedCount: 1 } }, /activación se confirmó/], [{ ok: false, type: 'network' }, /activación no se confirmó/]]) {
    const e = environment('logica', { respond: () => response }); await flush(); e.open(); e.setFailure({ ok: false, type: 'network' }); await e.submit('x');
    assert.equal(e.nodes['portal-courses'].hidden, true); assert.match(e.nodes['portal-status'].textContent, text); assert.equal(e.nodes['portal-retry'].hidden, false);
    e.setFailure(null); await e.nodes['portal-retry'].handlers.click(); assert.equal(e.nodes['portal-courses'].hidden, false); assert.equal(requests(e).length, 1);
  }
});

test('401 retira el contenido; 403 revalida antes de mostrarlo', async () => {
  for (const status of [401,403]) {
    const e = environment('logica', { respond: () => ({ ok: false, type: 'http', status }) }); await flush(); e.open(); await e.submit('x');
    if (status === 401) { assert.equal(e.nodes['portal-courses'].hidden, true); assert.match(e.nodes['portal-status'].textContent, /sesión no es válida/); }
    else { assert.equal(e.calls.filter(c => c[0] === 'session').length, 2); assert.match(message(e), /denegó/); }
  }
});

test('envío simultáneo, cierre y respuestas obsoletas por generación o expiración', async () => {
  for (const change of ['logout','storage','expiry']) {
    const wait = deferred(), e = environment('logica', { respond: () => wait.promise }); await flush(); e.open();
    const first = e.submit('x'); await flush(); await e.submit('y'); assert.equal(requests(e).length, 1);
    if (change === 'logout') await e.nodes['portal-logout'].handlers.click();
    else if (change === 'storage') { e.setGeneration('g2'); e.listeners.storage({ key: 'quynza-session-generation-student', oldValue: 'g1', newValue: 'g2' }); }
    else { e.setNow(Date.now() + 10 * 60 * 60 * 1000); e.timers.find(t => t.ms > 1000).fn(); }
    assert.equal(e.nodes['portal-courses'].hidden, true);
    wait.resolve({ ok: true, status: 200, data: { status: 'activated', grantedCount: 1 } }); await first;
    assert.equal(e.nodes['portal-courses'].hidden, true); assert.equal(requests(e).length, 1);
  }
});

test('sin persistencia ni cliente HTTP alternativo', () => {
  const source = read('js/academico/activation.js');
  assert.doesNotMatch(source, /localStorage|sessionStorage|console\.|fetch\(|XMLHttpRequest|supabase/i);
  assert.match(source, /withExclusiveSession/); assert.match(source, /QuynzaAPI\.request/);
});

test('una respuesta de activación no concede cursos y la identidad cambiada invalida resultados', async () => {
  const e = environment('logica', { respond: () => ({ ok: true, status: 200, data: { status: 'activated', grantedCount: 2, courseIds: ['iot'] } }) });
  await flush(); e.open(); await e.submit('x'); assert.deepEqual(visible(e), ['logica']);
  const wait = deferred(), changed = environment('logica', { respond: () => wait.promise });
  await flush(); changed.open(); const pending = changed.submit('x'); await flush();
  changed.setIdentity({ ...changed.identity(), user: { id: 'otra', username: 'otra' } });
  wait.resolve({ ok: true, status: 200, data: { status: 'activated', grantedCount: 1 } }); await pending;
  assert.equal(changed.nodes['portal-courses'].hidden, true);
});
test('el cliente centralizado interpreta Retry-After de activación sin alterar otros consumidores', async () => {
  async function readHeader(header, activation = true) {
    const window = {}, response = { status: 429, ok: false, headers: { get(name) { return name === 'retry-after' ? header : null; } }, async text() { return '{}'; } };
    vm.runInNewContext(read('js/api_client.js'), { window, AbortController, TextDecoder, Date, Number, setTimeout, clearTimeout, fetch: async () => response });
    return window.QuynzaAPI.request('/register?action=activate', { includeRetryAfter: true, ...(activation ? { retryAfterMode: 'activation' } : {}) });
  }
  assert.equal((await readHeader('1200')).retryAfter, 1200);
  assert.equal((await readHeader('1200', false)).retryAfter, undefined);
  assert.equal((await readHeader('0')).retryAfter, 0);
  assert.equal((await readHeader('no disponible')).retryAfter, undefined);
  const date = new Date(Date.now() + 30000).toUTCString();
  const seconds = (await readHeader(date)).retryAfter;
  assert.ok(seconds >= 28 && seconds <= 30);
});
test('el bloqueo real impide escrituras concurrentes entre pestañas sin anidar la revalidación', async () => {
  let held = false;
  const locks = { async request(name, options, callback) {
    assert.equal(name, 'quynza-session-student'); assert.equal(options.ifAvailable, true);
    if (held) return callback(null);
    held = true; try { return await callback({ name }); } finally { held = false; }
  } };
  function session() {
    const window = { navigator: { locks }, localStorage: { getItem() { return null; } }, name: '' };
    vm.runInNewContext(read('js/auth_session.js'), { window }); return window.QuynzaSession;
  }
  const first = session(), second = session(), gate = deferred();
  const operation = first.withExclusiveSession('student', () => gate.promise);
  assert.equal((await second.withExclusiveSession('student', () => { throw Error('envío simultáneo'); })).type, 'busy');
  gate.resolve({ ok: true }); await operation;
  assert.equal((await second.withExclusiveSession('student', () => ({ ok: true }))).ok, true);
});
