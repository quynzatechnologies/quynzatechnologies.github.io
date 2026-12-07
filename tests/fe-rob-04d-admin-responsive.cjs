const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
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
  assert.match(rule('#usuario-admin + .row'), /flex-wrap:\s*wrap/);
  assert.match(rule('#course-id-register'), /max-width:\s*100%/);
  assert.match(rule('#json-editor'), /max-width:\s*100%/);
  assert.match(css, /\.courses-layout button\s*\{[^}]*white-space:\s*normal/);
  assert.match(css, /@media\s*\(max-width:\s*991px\)[\s\S]*?\.courses-list\s*\{\s*border-right:\s*0/);
});
test('tablas y mensajes disponen de desbordamiento local', () => {
  assert.match(rule('#messages-container'), /overflow-x:\s*auto/);
  assert.match(css, /#content-curso #content #tablaCursos,\s*#content-curso #content \.admin-table\s*\{[^}]*overflow-x:\s*auto/);
  assert.match(rule('#messages-container td'), /overflow-wrap:\s*anywhere/);
  assert.match(rule('#content-curso #content #messages-container table'), /display:\s*table/);
});
test('rejillas de estadísticas pueden contraerse', () => {
  assert.match(rule('#stats-content .charts-grid'), /minmax\(min\(420px,\s*100%\),\s*1fr\)/);
  assert.match(rule('#stats-content .kpi-grid'), /minmax\(min\(220px,\s*100%\),\s*1fr\)/);
  assert.match(rule('#stats-content .chart-card canvas'), /max-width:\s*100%/);
});
test('identificadores, guardas, recursos y acciones se conservan', () => {
  for (const name of ['dashboard', 'courses', 'messages', 'stats']) {
    const html = read(`admin/${name}_admin.html`);
    for (const token of ['id="all" hidden', 'id="auth-guard-status"', '/js/auth_guard.js', '/admin/js/logout_admin.js', `/admin/js/${name}_admin.js`, 'cerrarSesionAdmin()']) assert.ok(html.includes(token), `${name}: ${token}`);
  }
  const courses = read('admin/courses_admin.html');
  for (const id of ['tablaCursos', 'course-id-register', 'json-editor', 'btn-validar-json', 'btn-guardar-json', 'btn-revertir-json', 'btn-probar-curso', 'btn-upload-json', 'input-json-file']) assert.ok(courses.includes(`id="${id}"`), id);
  assert.match(courses, /id="json-editor"[^>]*disabled/);
  const messages = read('admin/messages_admin.html');
  for (const id of ['search-input', 'filter-subject', 'filter-date-from', 'filter-date-to', 'messages-container']) assert.ok(messages.includes(`id="${id}"`), id);
  const stats = read('admin/stats_admin.html');
  for (const id of ['chartCompletado', 'chartUsuarios', 'chartHora', 'chartDia', 'tablaRanking', 'tablaPopulares', 'tablaAbandonadas']) assert.ok(stats.includes(`id="${id}"`), id);
  for (const token of ['chart.js@4.5.1', 'chartjs-chart-matrix@3.0.7', 'integrity=', 'crossorigin="anonymous"']) assert.ok(stats.includes(token), token);
  assert.ok(read('admin/login_admin.html').includes('id="login-admin-form"'));
  assert.match(read('admin/js/messages_admin.js'), /celda\.textContent\s*=\s*valor/);
  assert.match(read('admin/js/messages_admin.js'), /confirm\(/);
});
test('sin ocultación horizontal global en las hojas propias', () => {
  for (const file of ['css/style.default.clean.css', 'css/style.sections.css', 'css/style.navbar.css']) {
    const clean = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of clean.matchAll(/(?:^|})\s*(?:html|body|html\s*,\s*body|body\s*,\s*html)\s*\{([^{}]*)\}/gm)) assert.doesNotMatch(match[1], /overflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i);
  }
});
// Control histórico de esta intervención, fijado a su commit inicial.
test('alcance histórico: HTML y lógica administrativa sin cambios desde 1562d84', () => {
  execFileSync('git', ['diff', '--exit-code', '1562d840ba44ac0de8a95e3881cc7618ceb67ba9', '--', 'admin', 'js'], { cwd: root, stdio: 'pipe' });
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'admin', 'js'], { cwd: root, encoding: 'utf8' });
  assert.equal(untracked.trim(), '');
});
console.log('Comprobaciones estáticas: no acreditan funcionamiento ni presentación visual.');
process.exitCode = failures ? 1 : 0;
