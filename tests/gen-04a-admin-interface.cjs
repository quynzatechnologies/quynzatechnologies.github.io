const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const front = path.join(root, 'src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = name => read(`src/frontend/admin/${name}_admin.html`);
const shell = read('src/frontend/admin/js/admin_shell.js');
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK', name); } catch (error) { failures++; console.error('FAIL', name, error.stack); } }

test('estructura protegida y controles compartidos', () => {
  for (const name of ['dashboard', 'courses', 'messages', 'stats']) {
    const page = html(name);
    for (const token of ['id="all" hidden', 'id="auth-guard-status"', 'id="auth-guard-retry"', '/js/api_client.js', '/js/auth_session.js', '/js/auth_guard.js', '/admin/js/logout_admin.js', `/admin/js/${name}_admin.js`, '/admin/js/admin_shell.js', 'id="admin-main"', 'id="admin-navigation"']) assert.ok(page.includes(token), name + ': ' + token);
    assert.match(page, new RegExp(`data-section="${name}"`));
    assert.match(page, /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']\/admin\/admin\.css["'][^>]*>/i);
    assert.doesNotMatch(page, /data-auth-role=["'](?!admin["'])/);
  }
  assert.match(read('src/frontend/admin/admin.css'), /(?:^|})\s*\[hidden\]\s*\{\s*display:\s*none\s*!important\s*;?\s*\}/m);
  const guard = read('src/frontend/js/auth_guard.js');
  assert.match(guard, /dataset\.authRole\s*\|\|\s*"admin"/);
  assert.match(guard, /if \(content\) content\.hidden = true/);
  assert.match(guard, /getSession\(role\)/);
  assert.match(guard, /document\.getElementById\("all"\)\.hidden = false/);
  assert.match(shell, /cerrarSesionAdmin\(\)/);
  assert.match(shell, /aria-current/);
  assert.match(shell, /Saltar al contenido/);
  assert.match(shell, /Navegación administrativa/);
  assert.match(shell, /\["students", "Estudiantes", "\/admin\/students_admin\.html"\]/);
  assert.match(shell, /\["codes", "Códigos", "\/admin\/codes_admin\.html"\]/);
  assert.doesNotMatch(shell, /user\.username|localStorage|QuynzaAPI\.request/);
});

test('rutas locales de navegación y accesos existen', () => {
  const pages = ['login', 'dashboard', 'courses', 'messages', 'stats'];
  const sources = [shell, ...pages.map(html)];
  for (const source of sources) for (const match of source.matchAll(/(?:href=["']|["'])(\/admin\/[a-z_]+\.html)["']/g)) {
    assert.ok(fs.existsSync(path.join(front, match[1].slice(1))), match[1]);
  }
  for (const name of ['dashboard', 'courses', 'messages', 'stats']) assert.ok(shell.includes(`/admin/${name}_admin.html`));
  assert.ok(fs.existsSync(path.join(front, 'portal-academico/index.html')));
});

test('ingreso, controles funcionales y sesión existentes', () => {
  const login = html('login');
  for (const id of ['admin-usuario', 'admin-contraseña']) assert.ok(login.includes(`for="${id}"`) && login.includes(`id="${id}"`));
  assert.match(login, /id="admin-login-error" role="alert"/);
  assert.match(read('src/frontend/admin/js/login_admin.js'), /QuynzaSession\.login\("admin"/);
  assert.match(read('src/frontend/admin/js/logout_admin.js'), /QuynzaSession\.logout\("admin"/);
  for (const name of ['courses', 'messages']) assert.match(read(`src/frontend/admin/js/${name}_admin.js`), /QuynzaAuthGuard\.request/);
  assert.match(read('src/frontend/admin/js/stats_admin.js'), /guard\.request\(/);
  for (const id of ['tablaCursos', 'json-editor', 'btn-guardar-json', 'btn-validar-json', 'input-json-file']) assert.ok(html('courses').includes(`id="${id}"`));
  for (const id of ['search-input', 'filter-subject', 'filter-date-from', 'filter-date-to', 'refresh-messages', 'messages-container']) assert.ok(html('messages').includes(`id="${id}"`));
  for (const id of ['stats-status', 'analytics-states', 'analytics-courses', 'curriculum-body']) assert.ok(html('stats').includes(`id="${id}"`));
  assert.match(read('src/frontend/admin/js/messages_admin.js'), /elemento\.textContent\s*=\s*valor/);
  assert.doesNotMatch(html('dashboard'), /kpi_|chart|\/admin\/stats\?/);
});

test('foco, movilidad y preferencias de movimiento', () => {
  const css = read('src/frontend/admin/admin.css');
  for (const token of [':focus-visible', 'prefers-reduced-motion', 'max-width: 767px', 'grid-template-columns: minmax(0, 1fr)', 'overflow-x: auto']) assert.ok(css.includes(token), token);
  assert.match(html('login'), /name="viewport"/);
  assert.match(html('login'), /autocomplete="current-password"/);
});

test('simulador: roles separados, mutaciones locales y rechazo por defecto', () => {
  const { createMockApi, backendOrigin } = require('../devtools/preview/fixtures/mock-api.cjs');
  const { scenarios } = require('../devtools/preview/fixtures/mock-scenarios.cjs');
  const api = createMockApi(scenarios['admin-local'], front);
  const call = (p, method = 'GET', body) => api.handle(new URL(backendOrigin + p), method, body);
  assert.equal(call('/api/admin/login?action=session').status, 401);
  assert.equal(call('/api/admin/courses?action=list').status, 401);
  assert.equal(call('/api/admin/login', 'POST', { username: 'estudiante-demo', password: 'demo-local' }).status, 401);
  assert.equal(call('/api/admin/login', 'POST', { username: 'admin-demo', password: 'admin-local' }).status, 200);
  assert.equal(call('/api/admin/login?action=session').data.role, 'admin');
  assert.equal(call('/api/login?action=session').status, 401);
  assert.ok(call('/api/admin/courses?action=list').data.data.length);
  assert.ok(call('/api/admin/messages/list').data.length >= 3);
  assert.equal(call('/api/admin/messages/mark-read', 'POST', { id: 'demo-1' }).data.success, true);
  assert.equal(call('/api/admin/messages/list').data.find(x => x.id === 'demo-1').read, true);
  assert.equal(call('/api/admin/stats?view=global').status, 200);
  assert.equal(api.endpoint(new URL(backendOrigin + '/api/admin/unknown'), 'GET'), false);
  call('/api/admin/login?action=logout', 'POST');
  assert.equal(call('/api/admin/login?action=session').status, 401);
  assert.equal(call('/api/admin/messages/list').status, 401);
  assert.equal(createMockApi(scenarios['sin-sesion'], front).endpoint(new URL(backendOrigin + '/api/admin/login'), 'POST'), false);
  const launcher = read('devtools/preview/preview-launcher.cjs');
  for (const token of ["route.abort('blockedbyclient')", "routeWebSocket('**/*'", "serviceWorkers: 'block'", 'url.origin !== backendOrigin', 'admin/login_admin.html']) assert.ok(launcher.includes(token), token);
});

console.log('Pruebas locales; no sustituyen revisión visual, accesibilidad manual ni backend real.');
process.exitCode = failures ? 1 : 0;
