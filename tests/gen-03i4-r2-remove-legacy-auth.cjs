// GEN-03.I.4.R2: comprobaciones aisladas; requiere Git y la referencia 9795d83.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { withAuthorizedChanges } = require('./helpers/gen-03i4-historical.cjs');
const repo = path.resolve(__dirname, '..');
const frontend = path.join(repo, 'src/frontend');
const read = p => fs.readFileSync(path.join(repo, p), 'utf8').replace(/\r\n/g, '\n');
const before = p => execFileSync('git', ['show', `9795d83:${p}`], { cwd: repo, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const courses = ['logica', 'micropython', 'iot'];
const compatibility = courses.map(c => `src/frontend/products/curso_${c}/login.html`);
const redirect = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta http-equiv="refresh" content="0; url=/portal-academico/">
  <title>Portal académico</title>
</head>
<body>
  <p>El acceso académico se encuentra en el <a href="/portal-academico/">portal académico</a>.</p>
</body>
</html>
`;
function once(source, oldValue, newValue) {
  assert.equal(source.split(oldValue).length - 1, 1, oldValue);
  return source.replace(oldValue, newValue);
}
function unchanged(file) {
  if (/\.(?:html|js|cjs|css|json|md|txt)$/i.test(file) || file.endsWith('/.gitignore')) {
    let expected = require('./helpers/gen-04c-historical.cjs')(file.slice('src/frontend/'.length), before(file));
    if (file === 'src/frontend/js/academico/dashboard.js') {
      expected = once(expected, '      const structure = await request(id, "/admin/courses?action=academic-get&course_id=" + encodeURIComponent(id));\n', '      link.hidden = true;\n      const structure = await request(id, "/admin/courses?action=academic-get&course_id=" + encodeURIComponent(id));\n');
      expected = once(expected, '      const row = structure?.ok && structure.status === 200 && structure.data?.data;\n', '      if (structure?.status === 409 && structure.data?.code === "COURSE_UNAVAILABLE") {\n        progress.textContent = "Curso temporalmente no disponible. Conservas tu derecho de acceso."; totals(); return;\n      }\n      const row = structure?.ok && structure.status === 200 && structure.data?.data;\n');
      expected = once(expected, '      link.textContent = (summary.completed === summary.total', '      link.hidden = false;\n      link.textContent = (summary.completed === summary.total');
    }
    assert.equal(read(file), expected, file);
  } else {
    const expected = execFileSync('git', ['show', `9795d83:${file}`], { cwd: repo, maxBuffer: 100 * 1024 * 1024 });
    assert.deepEqual(fs.readFileSync(path.join(repo, file)), expected, file);
  }
}

test('solo el portal ofrece formularios académicos; compatibilidad estática y destino fijo', () => {
  for (const file of compatibility) {
    assert.equal(read(file), redirect, file);
    assert.doesNotMatch(read(file), /<form\b|<script\b|<link\b|https?:|[?&#]/i);
  }
  for (const file of walk(frontend).filter(p => p.endsWith('.html') && !p.includes(`${path.sep}admin${path.sep}`))) {
    const html = fs.readFileSync(file, 'utf8');
    if (file === path.join(frontend, 'portal-academico', 'index.html')) {
      assert.deepEqual([...html.matchAll(/<form\s+id="([^"]+)"/g)].map(m => m[1]), ['portal-login', 'portal-register', 'activation-form']);
    } else assert.doesNotMatch(html, /type\s*=\s*["']password["']|id\s*=\s*["'](?:portal-login|portal-register|register-form|login-form)/i, file);
  }
});

test('controladores eliminados y ningún enlace o script activo hacia las rutas históricas', () => {
  for (const c of courses) assert.ok(!fs.existsSync(path.join(frontend, `js/login_${c}.js`)));
  for (const file of walk(frontend).filter(p => /\.(html|js|css)$/i.test(p))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /login_(?:iot|logica|micropython)\.js|portal-legacy|academic__legacy|toggle-register|register-form-container/i, file);
    assert.doesNotMatch(source, /(?:href|src|data-auth-login)\s*=\s*["'][^"']*\/products\/curso_(?:iot|logica|micropython)\/login\.html/i, file);
  }
  for (const c of courses) {
    const page = read(`src/frontend/products/curso_${c}/index.html`);
    assert.match(page, /href="\/portal-academico\/">Acceso para estudiantes/);
    const classroom = read(`src/frontend/products/curso_${c}/contenido/index.html`);
    assert.ok(classroom.includes(`data-auth-course="${c}" data-auth-login="/portal-academico/"`));
  }
});

test('portal y cargador solo contienen las retiradas autorizadas', () => {
  let html = before('src/frontend/portal-academico/index.html');
  html = once(html, 'Activa JavaScript para usar el acceso académico. También puedes utilizar los accesos anteriores.', 'Activa JavaScript para usar el acceso académico.');
  const legacy = html.match(/    <details id="portal-legacy"[\s\S]*?    <\/details>\n/);
  assert.ok(legacy); html = once(html, legacy[0], '');
  for (const course of courses) html = once(html, `<a class="button button--primary" href="/products/curso_${course}/contenido/">`, `<a class="button button--primary" hidden href="/products/curso_${course}/contenido/">`);
  assert.equal(read('src/frontend/portal-academico/index.html'), html);
  let portal = before('src/frontend/js/academico/portal.js');
  for (const line of ['    const legacy = document.getElementById("portal-legacy");\n', '        legacy.hidden = false;\n', '        legacy.hidden = true;\n']) portal = once(portal, line, '');
  assert.equal(read('src/frontend/js/academico/portal.js'), portal);
  let css = before('src/frontend/css/pages/academic-portal.css');
  const rules = css.match(/^\.academic__legacy[^\n]*\n/gm); assert.equal(rules.length, 3);
  for (const rule of rules) css = once(css, rule, '');
  assert.equal(read('src/frontend/css/pages/academic-portal.css'), css);
  assert.equal(read('src/frontend/js/load_html_created.js'), withAuthorizedChanges('js/load_html_created.js', before('src/frontend/js/load_html_created.js')));
  assert.match(portal, /QuynzaSession\.login\(role/);
  assert.match(portal, /QuynzaSession\.getSession\(role\)/);
  assert.match(portal, /QuynzaAPI\.request\("\/register"/);
  assert.match(portal, /result\.courseIds\.includes\(card\.dataset\.course\)/);
  assert.doesNotMatch(portal, /returnTo|location\.(?:href|assign|replace)\s*[(=]/i);
});

test('sesión autoritativa, Web Locks, derechos, progreso y activación permanecen íntegros', () => {
  for (const p of ['js/api_client.js', 'js/auth_session.js', 'js/auth_guard.js', 'js/logout_student.js', 'js/progreso_api.js', 'js/progreso_state.js', 'js/academico/dashboard.js', 'js/academico/activation.js', ...courses.map(c => `js/loader_${c}.js`)]) unchanged('src/frontend/' + p);
  const session = read('src/frontend/js/auth_session.js');
  assert.match(session, /\?action=session/); assert.match(session, /locks\.request/); assert.match(session, /courseIds/);
  assert.match(read('src/frontend/js/auth_guard.js'), /result\.courseIds\.includes\(course\)/);
  const activation = read('src/frontend/js/academico/activation.js');
  assert.match(activation, /withExclusiveSession\("student"/); assert.match(activation, /\/register\?action=activate/);
});

test('administración, aulas, dependencias compartidas y simulador conservados', () => {
  // GEN-04.A modificó estas rutas después de GEN-03.I.4.R2; conservar
  // la comprobación histórica entre las dos revisiones anteriores al rediseño.
  const historicalAdmin = execFileSync('git', ['diff', '--name-only', '9795d83', '4fa789b342c2b50597c171c3bbaebb817c6654d1', '--', 'src/frontend/admin', 'devtools/preview'], { cwd: repo, encoding: 'utf8' }).trim();
  assert.equal(historicalAdmin, '');
  const protectedPaths = courses.map(c => `src/frontend/products/curso_${c}/contenido`);
  for (const dir of protectedPaths) {
    const tracked = execFileSync('git', ['ls-tree', '-r', '-z', '--name-only', '9795d83', '--', dir], { cwd: repo, encoding: 'utf8' }).split('\0').filter(Boolean);
    assert.ok(tracked.length, dir);
    for (const file of tracked) unchanged(file);
    const current = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', dir], { cwd: repo, encoding: 'utf8' }).split('\0').filter(Boolean);
    assert.deepEqual(current.sort(), tracked.sort(), dir);
  }
  const resources = read('devtools/preview/resources.cjs');
  for (const dependency of ['jquery-3.7.1.min.js', 'ace.js', 'skulpt.min.js', 'skulpt-stdlib.js', 'mode-python.js', 'theme-chrome.js']) assert.ok(resources.includes(dependency));
  assert.match(read('src/frontend/admin/login_admin.html'), /\/admin\/js\/login_admin\.js/);
  assert.match(read('src/frontend/products/curso_micropython/contenido/index.html'), /jquery-3\.7\.1/);
  assert.match(read('devtools/preview/fixtures/mock-api.cjs'), /\/api\/register/);
  const docs = read('devtools/README.md');
  for (const fixture of ['QZDEMA2345', 'QZDEMB2345', 'QZDEMC2345', 'sin-sesion', 'activacion-incierta']) assert.ok(docs.includes(fixture), fixture);
});
