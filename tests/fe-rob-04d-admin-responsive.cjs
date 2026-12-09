const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8');
const css = read('css/style.sections.css');
let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`OK ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}
function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(escaped + '\\s*\\{([^{}]*)\\}'));
  assert.ok(match, selector);
  return match[1];
}

test('cabecera y campos administrativos se ajustan', () => {
  const admin=read('admin/admin.css'), courses=read('admin/courses.css');
  const header = [...admin.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(m => m[1].split(',').some(s => s.trim() === '.admin-header') && /display:\s*flex\b/.test(m[2]));
  assert.ok(header, 'la cabecera administrativa usa flex');
  assert.match(admin, /@media\s*\(max-width:\s*767px\)\s*\{[\s\S]*?\.admin-header\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(courses,/\.courses-filters\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(courses,/#json-editor\s*\{[^}]*width:\s*100%/);
  assert.match(courses,/@media\s*\(max-width:\s*767px\)/);
});
test('tablas y mensajes disponen de desbordamiento local', () => {
  assert.match(rule('#messages-container'), /overflow-x:\s*auto/);
  assert.match(read('admin/courses.css'), /\.courses-table\s*\{[^}]*overflow-x:\s*auto/);
  assert.match(rule('#messages-container td'), /overflow-wrap:\s*anywhere/);
  assert.match(rule('#content-curso #content #messages-container table'), /display:\s*table/);
});
test('rejillas de estadísticas pueden contraerse', () => {
  const analytics=read('admin/analytics.css');
  assert.match(analytics,/\.analytics-kpis\s*\{[^}]*minmax\(min\(100%,\s*12rem\)/);
  assert.match(analytics,/\.analytics-scroll\s*\{[^}]*overflow-x:\s*auto/);
  assert.match(analytics,/@media\s*\(max-width:\s*767px\)/);
});
test('identificadores, guardas, recursos y acciones se conservan', () => {
  for (const name of ['dashboard', 'courses', 'messages', 'stats']) {
    const html = read(`admin/${name}_admin.html`);
    for (const token of ['id="all" hidden', 'id="auth-guard-status"', '/js/auth_guard.js', '/admin/js/logout_admin.js', `/admin/js/${name}_admin.js`, '/admin/js/admin_shell.js']) assert.ok(html.includes(token), `${name}: ${token}`);
  }
  assert.match(read('admin/js/admin_shell.js'), /cerrarSesionAdmin\(\)/);
  const courses = read('admin/courses_admin.html');
  for (const id of ['tablaCursos', 'course-id-register', 'json-editor', 'btn-validar-json', 'btn-guardar-json', 'btn-revertir-json', 'btn-probar-curso', 'btn-upload-json', 'input-json-file']) assert.ok(courses.includes(`id="${id}"`), id);
  assert.match(courses, /id="json-editor"[^>]*disabled/);
  const messages = read('admin/messages_admin.html');
  for (const id of ['search-input', 'filter-subject', 'filter-date-from', 'filter-date-to', 'messages-container']) assert.ok(messages.includes(`id="${id}"`), id);
  const stats = read('admin/stats_admin.html');
  for (const id of ['analytics-summary', 'analytics-states', 'analytics-courses', 'curriculum-body']) assert.ok(stats.includes(`id="${id}"`), id);
  assert.doesNotMatch(stats, /chart\.js|chartjs-chart-matrix/);
  assert.ok(read('admin/login_admin.html').includes('id="login-admin-form"'));
  assert.match(read('admin/js/messages_admin.js'), /elemento\.textContent\s*=\s*valor/);
  assert.match(read('admin/js/messages_admin.js'), /window\.adminConfirm\(/);
});
test('sin ocultación horizontal global en las hojas propias', () => {
  for (const file of ['css/style.default.clean.css', 'css/style.sections.css', 'css/style.navbar.css']) {
    const clean = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of clean.matchAll(/(?:^|})\s*(?:html|body|html\s*,\s*body|body\s*,\s*html)\s*\{([^{}]*)\}/gm)) assert.doesNotMatch(match[1], /overflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i);
  }
});
// Control histórico de esta intervención, fijado a su commit inicial.
test('alcance histórico: HTML y lógica administrativa entre 1562d84 y af079d0', () => {
  execFileSync('git', ['diff', '--exit-code', '1562d840ba44ac0de8a95e3881cc7618ceb67ba9', 'af079d0', '--', 'admin', 'js'], { cwd: root, stdio: 'pipe' });
});
console.log('Comprobaciones estáticas: no acreditan funcionamiento ni presentación visual.');
process.exitCode = failures ? 1 : 0;
