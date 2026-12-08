// Contratos en memoria: no requiere navegador ni servicios externos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createMockApi, backendOrigin } = require('../devtools/preview/fixtures/mock-api.cjs');
const { scenarios, user, credentials } = require('../devtools/preview/fixtures/mock-scenarios.cjs');
const root = path.resolve(__dirname, '../src/frontend');
const create = name => createMockApi(scenarios[name], root);
const call = (api, route, method = 'GET', body = null, headers) =>
  api.handle(new URL(backendOrigin + route), method, body, headers);
const activate = (api, code) => call(api, '/api/register?action=activate', 'POST', { code });
const register = (api, code, course_id, username) =>
  call(api, '/api/register', 'POST', { code, course_id, username, password: 'clave-local-123' });
const login = (api, username, password = 'clave-local-123') => call(api, '/api/login', 'POST', { username, password });
const logout = api => call(api, '/api/login?action=logout', 'POST');
const session = api => call(api, '/api/login?action=session');
const structure = (api, id) => call(api, `/api/admin/courses?action=academic-get&course_id=${id}`);
const progress = (api, course, id) => call(api, `/api/progreso?action=obtener&course_id=${course}&user_id=${id}`);
const granted = count => ({ status: 200, data: { status: 'activated', grantedCount: count } });
const invalid = { status: 400, data: { error: 'Código de activación inválido', code: 'INVALID_ACTIVATION_CODE' } };
const noAccess = { status: 409, data: { error: 'La cuenta no recibe nuevos accesos', code: 'NO_NEW_ACCESS' } };
const uncertain = { status: 503, data: { error: 'No se pudo confirmar la activación', code: 'ACTIVATION_UNCONFIRMED' } };

test('activación en ambos sentidos y desde una cuenta sin cursos', () => {
  for (const [name, code, count, expected] of [
    ['logica', 'QZDEMB2345', 2, ['logica', 'micropython', 'iot']],
    ['micropython-iot', 'QZDEMA2345', 1, ['micropython', 'iot', 'logica']],
    ['sin-cursos', 'QZDEMB2345', 2, ['micropython', 'iot']]
  ]) {
    const api = create(name), before = session(api).data;
    assert.deepEqual(activate(api, code), granted(count));
    const after = session(api).data;
    assert.deepEqual(after.courseIds, expected);
    assert.deepEqual(after.user, before.user);
    assert.equal(after.expiresAt, before.expiresAt);
    for (const id of ['logica', 'micropython', 'iot']) {
      assert.equal(structure(api, id).status, expected.includes(id) ? 200 : 403);
      assert.equal(progress(api, id, user.id).status, expected.includes(id) ? 200 : 403);
    }
    assert.deepEqual(activate(api, code), invalid);
  }
});

test('derechos parciales y sin nuevos accesos no consumen derechos ni códigos de más', () => {
  const partial = createMockApi({ courseIds: ['micropython'] }, root);
  assert.deepEqual(activate(partial, 'QZDEMB2345'), granted(1));
  assert.deepEqual(session(partial).data.courseIds, ['micropython', 'iot']);
  const api = create('tres-cursos');
  assert.deepEqual(activate(api, 'QZDEMB2345'), noAccess);
  assert.deepEqual(activate(api, 'QZDEMB2345'), noAccess);
  assert.equal(register(api, 'QZDEMB2345', 'iot', 'otra').status, 200);
  assert.deepEqual(activate(api, 'QZDEMC2345'), noAccess);
  assert.equal(register(api, 'QZDEMC2345', 'micropython', 'tercera').status, 200);
});

test('reserva compartida, identidad activa, contraseña y progreso aislado', () => {
  const api = create('logica');
  assert.equal(register(api, 'QZDEMC2345', 'iot', 'otra').status, 200);
  assert.deepEqual(activate(api, 'QZDEMC2345'), invalid);
  assert.equal(call(api, '/api/progreso?action=guardar', 'POST', { course_id: 'logica', user_id: user.id,
    leccion_id: 'inicio', modo: 'estado', completado: true, ultima_visita: '2026-01-01T12:00:00Z', tiempo_lectura_seg: 42 }).status, 200);
  const before = progress(api, 'logica', user.id).data;
  assert.deepEqual(activate(api, 'QZDEMB2345'), granted(2));
  assert.deepEqual(progress(api, 'logica', user.id).data, before);
  assert.equal(register(api, 'QZDEMB2345', 'iot', 'tercera').status, 400);
  logout(api);
  assert.equal(login(api, 'otra').status, 200);
  const other = session(api).data.user.id;
  assert.notEqual(other, user.id);
  assert.deepEqual(session(api).data.courseIds, ['micropython', 'iot']);
  assert.equal(progress(api, 'logica', user.id).status, 403);
  assert.deepEqual(activate(api, 'QZDEMA2345'), granted(1));
  assert.deepEqual(progress(api, 'logica', other).data.registros, []);
  logout(api);
  assert.equal(login(api, credentials.username, credentials.password).status, 200);
  assert.deepEqual(progress(api, 'logica', user.id).data, before);
});

test('sesión ausente o expirada no modifica ni consume el código', () => {
  for (const name of ['sin-sesion', 'sesion-expirada']) {
    const api = create(name);
    assert.deepEqual(activate(api, 'QZDEMA2345'), { status: 401, data: { error: 'Sesión inválida' } });
    assert.equal(register(api, 'QZDEMA2345', 'logica', 'nueva').status, 200);
  }
  const api = create('logica');
  const now = Date.now;
  try {
    Date.now = () => now() + 9 * 60 * 60 * 1000;
    assert.equal(activate(api, 'QZDEMB2345').status, 401);
    assert.equal(session(api).status, 401);
  } finally { Date.now = now; }
  assert.deepEqual(activate(api, 'QZDEMB2345'), granted(2));
});

test('cuerpo, código, tipo JSON y acción según contrato', () => {
  const api = create('activacion-limite');
  const route = '/api/register?action=activate';
  for (const body of [null, [], {}, { code: 'QZDEMA2345', user_id: user.id }, { code: 'x', course_id: 'logica' }, { code: 'x', action: 'activate' }])
    assert.deepEqual(call(api, route, 'POST', body), { status: 400, data: { error: 'Entrada inválida' } });
  for (const code of [null, 1, '', '  ', 'é'.repeat(128) + 'a', ...[...Array(32).keys(), 127].map(n => `a${String.fromCharCode(n)}`)])
    assert.deepEqual(activate(api, code), invalid);
  assert.equal(activate(api, 'é'.repeat(128)).status, 429);
  assert.equal(activate(api, '😀'.repeat(64)).status, 429);
  assert.deepEqual(activate(api, '😀'.repeat(64) + 'a'), invalid);
  assert.equal(call(api, route, 'POST', { code: 'x' }, { 'content-type': 'text/plain' }).status, 415);
  assert.equal(call(api, route, 'POST', { code: 'x' }, { 'content-type': 'application/json; charset="utf-8"' }).status, 429);
  for (const query of ['action=activate&action=activate', 'action=activate&action=other', 'action=other', 'action=', 'action=activate&user_id=1'])
    assert.deepEqual(call(api, '/api/register?' + query, 'POST', { code: 'x' }), { status: 400, data: { error: 'Acción inválida' } });
  assert.equal(call(api, route).status, 405);
  const ordinary = create('sin-cursos');
  assert.deepEqual(activate(ordinary, ' QZDEMA2345 '), invalid);
  assert.deepEqual(activate(ordinary, 'QZDEMA2345'), granted(1));
});

test('límite y resultados inciertos afectan solo activación y reflejan el estado real', () => {
  const limited = create('activacion-limite');
  assert.deepEqual(activate(limited, 'QZDEMB2345'), { status: 429, data: { error: 'Demasiados intentos' }, headers: { 'retry-after': '60' } });
  assert.deepEqual(session(limited).data.courseIds, ['logica']);
  assert.equal(structure(limited, 'logica').status, 200);
  assert.equal(register(limited, 'QZDEMB2345', 'iot', 'otra').status, 200);
  for (const [name, expected, consumed] of [
    ['activacion-incierta-con-derechos', ['logica', 'micropython', 'iot'], true],
    ['activacion-incierta-sin-cambios', ['logica'], false]
  ]) {
    const api = create(name);
    assert.deepEqual(activate(api, 'QZDEMB2345'), uncertain);
    assert.deepEqual(session(api).data.courseIds, expected);
    assert.equal(structure(api, 'iot').status, consumed ? 200 : 403);
    assert.equal(progress(api, 'logica', user.id).status, 200);
    assert.equal(register(api, 'QZDEMB2345', 'iot', 'otra').status, consumed ? 400 : 200);
  }
});

test('reinicio y escenarios existentes conservan su estado inicial y el aislamiento', () => {
  const api = create('logica');
  assert.deepEqual(activate(api, 'QZDEMB2345'), granted(2));
  const reset = create('logica');
  assert.deepEqual(session(reset).data.courseIds, ['logica']);
  assert.deepEqual(activate(reset, 'QZDEMB2345'), granted(2));
  for (const name of ['logica', 'micropython-iot', 'tres-cursos', 'progreso-parcial', 'sin-cursos', 'sin-sesion', 'sesion-expirada', 'backend-indisponible']) {
    const instance = create(name), config = scenarios[name];
    if (config.unavailable) assert.deepEqual(session(instance), { unavailable: true });
    else if (config.signedOut || config.expired) assert.equal(session(instance).status, 401);
    else assert.deepEqual(session(instance).data.courseIds, config.courseIds);
  }
  const launcher = fs.readFileSync(path.resolve(__dirname, '../devtools/preview/preview-launcher.cjs'), 'utf8');
  for (const pattern of [/serviceWorkers: 'block'/, /net\.createServer\(socket => socket\.destroy\(\)\)/,
    /url\.origin !== backendOrigin/, /route\.abort\('blockedbyclient'\)/, /access-control-expose-headers.*retry-after/]) assert.match(launcher, pattern);
  assert.doesNotMatch(launcher, /route\.fetch\s*\(/);
});
