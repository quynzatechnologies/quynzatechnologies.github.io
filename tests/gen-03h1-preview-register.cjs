const legacyAt9795d83 = require('./helpers/gen-03i4-r2-historical.cjs');
// Contratos del simulador, sin navegador, red ni servicios externos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createMockApi, backendOrigin } = require('../devtools/preview/fixtures/mock-api.cjs');
const { scenarios, user, credentials } = require('../devtools/preview/fixtures/mock-scenarios.cjs');
const { resources } = require('../devtools/preview/resources.cjs');
const { localResponse } = require('../devtools/preview/resource-cache.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const create = name => createMockApi(scenarios[name], path.join(root, 'src/frontend'));
const call = (api, endpoint, method = 'GET', body = null) => api.handle(new URL(backendOrigin + endpoint), method, body);
const register = (api, code, course_id, username, password = 'clave-local-123') =>
  call(api, '/api/register', 'POST', { code, course_id, username, password });
const login = (api, username, password = 'clave-local-123') => call(api, '/api/login', 'POST', { username, password });
const session = api => call(api, '/api/login?action=session');
const logout = api => call(api, '/api/login?action=logout', 'POST');
const progress = (api, course, id) => call(api, `/api/progreso?action=obtener&course_id=${course}&user_id=${id}`);

test('registro y derechos por producto para cada código y selección compatible', () => {
  const cases = [
    ['QZDEMA2345', 'logica', ['logica']],
    ['QZDEMB2345', 'micropython', ['micropython', 'iot']],
    ['QZDEMB2345', 'iot', ['micropython', 'iot']],
    ['QZDEMC2345', 'micropython', ['micropython', 'iot']],
    ['QZDEMC2345', 'iot', ['micropython', 'iot']]
  ];
  for (const [code, course, expected] of cases) {
    const api = create('sin-sesion');
    assert.equal(session(api).status, 401);
    assert.deepEqual(register(api, code, course, 'alumno-' + course), { status: 200, data: { message: 'Usuario registrado con éxito' } });
    assert.equal(session(api).status, 401);
    assert.equal(login(api, 'alumno-' + course).status, 200);
    const identity = session(api).data;
    assert.deepEqual(identity.courseIds, expected);
    assert.notEqual(identity.user.id, user.id);
    for (const other of ['logica', 'micropython', 'iot']) {
      assert.equal(call(api, `/api/admin/courses?action=academic-get&course_id=${other}`).status, expected.includes(other) ? 200 : 403);
    }
    for (const granted of expected) assert.deepEqual(progress(api, granted, identity.user.id).data.registros, []);
    logout(api);
    assert.equal(register(api, code, course, 'otro-' + course).status, 400);
  }
});

test('códigos incompatibles no se consumen y los códigos QMT son independientes', () => {
  const api = create('sin-sesion');
  assert.equal(register(api, 'QZDEMA2345', 'micropython', 'logica').status, 400);
  assert.equal(register(api, 'QZDEMA2345', 'iot', 'logica').status, 400);
  assert.equal(register(api, 'QZDEMA2345', 'logica', 'logica').status, 200);
  for (const [code, course, username] of [['QZDEMB2345', 'micropython', 'primero'], ['QZDEMC2345', 'iot', 'segundo']]) {
    assert.equal(register(api, code, 'logica', username).status, 400);
    assert.equal(register(api, code, course, username).status, 200);
    assert.equal(register(api, code, course, username + '-otro').status, 400);
  }
  assert.equal(login(api, 'primero').status, 200);
  const firstId = session(api).data.user.id;
  assert.equal(call(api, '/api/progreso?action=guardar', 'POST', { course_id: 'iot', user_id: firstId,
    leccion_id: 'inicio', modo: 'estado', completado: true, ultima_visita: '2026-01-01T12:00:00Z', tiempo_lectura_seg: 1 }).status, 200);
  logout(api);
  assert.equal(login(api, 'segundo').status, 200);
  const secondId = session(api).data.user.id;
  assert.notEqual(secondId, firstId);
  assert.deepEqual(session(api).data.courseIds, ['micropython', 'iot']);
  assert.deepEqual(progress(api, 'iot', secondId).data.registros, []);
  assert.equal(progress(api, 'iot', firstId).status, 403);
  logout(api);
  assert.equal(login(api, 'primero').status, 200);
  assert.equal(progress(api, 'iot', firstId).data.completadas.length, 1);
});

test('errores no consumen códigos y las contraseñas se miden en bytes UTF-8', () => {
  const api = create('sin-sesion');
  assert.equal(register(api, 'invalido', 'logica', 'nuevo').status, 400);
  assert.equal(register(api, 'QZDEMA2345', 'iot', 'nuevo').status, 400);
  assert.equal(register(api, 'QZDEMA2345', 'logica', credentials.username).status, 409);
  for (const password of ['', '       ', '1234567', 'é'.repeat(37)])
    assert.equal(register(api, 'QZDEMA2345', 'logica', 'nuevo', password).status, 400);
  assert.equal(register(api, 'QZDEMA2345', 'logica', 'nuevo', 'é'.repeat(36)).status, 200);
  assert.equal(login(api, 'nuevo', 'é'.repeat(36)).status, 200);
  assert.equal(register(api, 'QZDEMB2345', 'micropython', 'nuevo').status, 409);
  assert.equal(register(api, 'QZDEMB2345', 'micropython', 'otro').status, 200);
});

test('registro simulado valida bytes y controles sin consumir el código', () => {
  const api = create('sin-sesion');
  const code = 'QZDEMA2345';
  for (const username of ['', '  ', 'a'.repeat(129), 'é'.repeat(64) + 'a'])
    assert.equal(register(api, code, 'logica', username).status, 400);
  for (const password of ['a'.repeat(7), 'a'.repeat(73), 'é'.repeat(3) + 'a', '😀'.repeat(18) + 'a'])
    assert.equal(register(api, code, 'logica', 'nuevo', password).status, 400);
  for (const point of [...Array(32).keys(), 127]) {
    const control = String.fromCharCode(point);
    assert.equal(register(api, code + control, 'logica', 'nuevo').status, 400);
    assert.equal(register(api, code, 'logica', 'nuevo' + control).status, 400);
    assert.equal(register(api, code, 'logica', 'nuevo', 'clave-local' + control).status, 400);
  }
  assert.equal(register(api, code, 'otro', 'nuevo').status, 400);
  const username = 'é'.repeat(64), password = '😀'.repeat(18);
  assert.equal(register(api, code, 'logica', username, password).status, 200);
  assert.equal(login(api, username, password).status, 200);
  assert.equal(session(api).data.user.username, username);
  assert.equal(register(api, 'QZDEMB2345', 'micropython', '  usuario  ', '  clave123  ').status, 200);
  assert.equal(login(api, '  usuario  ', '  clave123  ').status, 200);
});

test('progreso y datos parciales permanecen aislados por identidad y se restablecen', () => {
  const api = create('progreso-parcial');
  assert.equal(progress(api, 'logica', user.id).data.completadas.length, 1);
  assert.equal(register(api, 'QZDEMA2345', 'logica', 'nuevo').status, 200);
  logout(api);
  login(api, 'nuevo');
  const id = session(api).data.user.id;
  assert.deepEqual(progress(api, 'logica', id).data.registros, []);
  assert.equal(progress(api, 'logica', user.id).status, 403);
  assert.equal(call(api, '/api/progreso?action=guardar', 'POST', { course_id: 'logica', user_id: id,
    leccion_id: 'inicio', modo: 'estado', completado: true, ultima_visita: '2026-01-01T12:00:00Z', tiempo_lectura_seg: 1 }).status, 200);
  logout(api);
  login(api, credentials.username, credentials.password);
  assert.equal(progress(api, 'logica', user.id).data.registros[0].tiempo_lectura_seg, 120);
  const reset = create('progreso-parcial');
  logout(reset);
  assert.equal(login(reset, 'nuevo').status, 401);
  assert.equal(register(reset, 'QZDEMA2345', 'logica', 'nuevo').status, 200);
  login(reset, 'nuevo');
  assert.deepEqual(progress(reset, 'logica', session(reset).data.user.id).data.registros, []);
});

test('escenarios anteriores y aislamiento de red conservados', () => {
  for (const [name, config] of Object.entries(scenarios)) {
    const api = create(name);
    if (config.unavailable) {
      assert.deepEqual(call(api, '/api/register', 'POST', {}), { unavailable: true });
      assert.deepEqual(session(api), { unavailable: true });
      continue;
    }
    assert.equal(session(api).status, config.expired || config.signedOut ? 401 : 200);
    assert.equal(login(api, credentials.username, credentials.password).status, 200);
    assert.deepEqual(session(api).data.courseIds, config.admin ? ['logica', 'iot'] : config.courseIds);
    logout(api);
    assert.equal(session(api).status, 401);
    assert.equal(call(api, '/api/register?other=1&action=unexpected', 'POST', {}).status, 400);
    assert.equal(api.endpoint(new URL(backendOrigin + '/api/unknown'), 'POST'), false);
  }
  const launcher = read('devtools/preview/preview-launcher.cjs');
  for (const pattern of [/serviceWorkers: 'block'/, /routeWebSocket\('\*\*\/\*', ws => ws\.close\(\)\)/,
    /net\.createServer\(socket => socket\.destroy\(\)\)/, /url\.origin !== backendOrigin/, /route\.abort\('blockedbyclient'\)/]) assert.match(launcher, pattern);
  assert.doesNotMatch(launcher, /route\.fetch\s*\(/);
  const jquery = resources.find(item => item.file === 'jquery-3.7.1.min.js');
  assert.equal(localResponse(jquery.url + '?other=1', 'GET', new Map([[jquery.url, Buffer.from('x')]])), null);
});

test('referencia 9795d83: formularios anteriores, contrato y jQuery con SRI exacto', () => {
  const jquery = resources.find(item => item.file === 'jquery-3.7.1.min.js');
  for (const course of ['logica', 'micropython', 'iot']) {
    const html = legacyAt9795d83(`products/curso_${course}/login.html`);
    const script = legacyAt9795d83(`js/login_${course}.js`);
    for (const id of ['toggle-register', 'register-form-container', 'register-form', 'code', 'new-usuario', 'new-contraseña'])
      assert.ok(html.includes(`id="${id}"`), id);
    assert.ok(html.includes(`src="${jquery.url}" integrity="${jquery.sri}"`));
    assert.match(script, /QuynzaAPI\.request\("\/register"/);
    assert.ok(script.includes(`course_id: "${course}"`));
    assert.match(script, /Usuario registrado con éxito/);
    assert.match(script, /bytes\(password\) < 8 \|\| bytes\(password\) > 72/);
  }
});
