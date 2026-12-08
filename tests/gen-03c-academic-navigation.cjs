// DOM y sesiones simulados: no hay navegador ni llamadas a servicios.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { withAuthorizedChanges } = require('./helpers/gen-03i4-historical.cjs');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src/frontend', p), 'utf8').replace(/\r\n/g, '\n');
const before = p => execFileSync('git', ['show', `e7b478e:src/frontend/${p}`], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const tags = s => [...s.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)].map(m => m[0]);
const flush = () => new Promise(resolve => setImmediate(resolve));
const session = () => ({ ok: true, user: { id: 'u', username: 'estudiante' }, courseIds: ['iot'], expiresAt: '2099-01-01T00:00:00Z', generation: 'g1' });
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }

function environment(getSession, logoutResult = { ok: true, remoteRevoked: true }) {
  const handlers = {}, timers = [], calls = [];
  const names = ['portal-login', 'portal-username', 'portal-password', 'portal-courses', 'portal-course-intro', 'portal-empty', 'portal-status', 'portal-retry', 'portal-logout', 'portal-login-layout', 'dashboard-title', 'academic-header', 'portal-public-header', 'portal-public-footer'];
  const nodes = Object.fromEntries(names.map(id => [id, { hidden: false, handlers: {}, value: '', addEventListener(name, fn) { this.handlers[name] = fn; }, setAttribute() {}, focus() {} }]));
  for (const id of ['portal-register', 'portal-register-course', 'portal-register-code', 'portal-register-username', 'portal-register-password', 'portal-register-confirm', 'portal-show-register', 'portal-show-login', 'portal-legacy']) nodes[id] = { hidden: false, handlers: {}, value: '', addEventListener(name, fn) { this.handlers[name] = fn; }, setAttribute() {}, focus() {} };
  nodes['academic-header'].hidden = true;
  nodes['portal-courses'].hidden = true;
  nodes['portal-login'].querySelector = () => ({});
  nodes['portal-register'].querySelector = () => ({});
  const cards = ['logica', 'micropython', 'iot'].map(course => ({ dataset: { course }, hidden: true }));
  nodes['portal-courses'].querySelectorAll = () => cards;
  let now = Date.now(), blocked = false, lost;
  class Clock extends Date { static now() { return now; } }
  const document = { getElementById: id => nodes[id], addEventListener() {}, hidden: false };
  const window = {
    QuynzaSession: {
      isBlocked: () => blocked, generation: () => ({ ok: true, value: 'g1' }),
      invalidate: role => calls.push(['invalidate', role]), block: role => { blocked = true; calls.push(['block', role]); },
      getSession, logout: role => { calls.push(['logout', role]); return Promise.resolve(logoutResult); }
    },
    QuynzaAcademicDashboard: { create(result, list, callback) { lost = callback; return { start() {}, stop() {} }; } },
    addEventListener(name, fn) { handlers[name] = fn; }, clearTimeout() {}, setTimeout(fn) { timers.push(fn); }, location: { reload() {} }
  };
  vm.runInNewContext(read('js/academico/portal.js'), { window, document, Date: Clock, Number, String });
  return { nodes, cards, calls, handlers, timers, lose: reason => lost(reason), setNow: value => { now = value; } };
}
function publicView(e) {
  assert.equal(e.nodes['academic-header'].hidden, true);
  assert.equal(e.nodes['portal-public-header'].hidden, false);
  assert.equal(e.nodes['portal-public-footer'].hidden, false);
  assert.equal(e.nodes['portal-courses'].hidden, true);
}
function academicView(e) {
  assert.equal(e.nodes['academic-header'].hidden, false);
  assert.equal(e.nodes['portal-public-header'].hidden, true);
  assert.equal(e.nodes['portal-public-footer'].hidden, true);
  assert.equal(e.nodes['portal-courses'].hidden, false);
}
function courseWithoutHeaderChanges(html, course) {
  return html
    .replace('data-auth-login="/portal-academico/"', `data-auth-login="/products/curso_${course}/login.html"`)
    .replace('<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>', `<a href="/products/curso_${course}/login.html">Cambiar de cuenta</a>`)
    .replace(/<script src="\/js\/academico\/progress-view\.js"><\/script>/g, '')
    .replace(/<link rel="stylesheet" href="\/css\/components\/academic-progress\.css">/g, '')
    // GEN-03.D/E añaden únicamente clases de presentación y hojas a las aulas.
    .replace(/<link rel="stylesheet" href="\/css\/(?:components\/academic-(?:sidebar|lesson|editor|classroom)|pages\/course-micropython)\.css">/g, '')
    .replace('<body class="academic-learning">', '<body>')
    .replace('class="div-content academic-classroom"', 'class="div-content"')
    .replace(`type="button" class="academic-sidebar-toggle" id="toggle-sidebar-${course}"`, `type="button" id="toggle-sidebar-${course}"`)
    .replace(`class="academic-sidebar" id="aside-nav-curso-${course}-container"`, `id="aside-nav-curso-${course}-container"`)
    .replace('id="content-curso" class="academic-lesson"', 'id="content-curso"')
    .replace(/<link rel="stylesheet" href="\/css\/(?:core\/tokens|components\/academic-header)\.css">/g, '')
    .replace(/<header class="academic-header">[\s\S]*?<\/header>/, '')
    .replace(/<header id="header-comm-container"><\/header>\s*<header id="header-nav-main-container"><\/header>/, '')
    .replace(/<button id="cerrar-sesion"[\s\S]*?<\/button>/, '')
    .replace(/<footer class="footer" id="footer-main-container"><\/footer>\s*<div class="copyright" id="footer-copyright-container"><\/div>/, '')
    .split('\n').map(line => line.trim()).filter(Boolean).join('\n');
}

test('cursos conservan guardas, controladores y navegación con un solo cierre', () => {
  for (const course of ['logica', 'micropython', 'iot']) {
    const p = `products/curso_${course}/contenido/index.html`, html = read(p), old = before(p);
    assert.match(html, /<div id="all" hidden>\s*<header class="academic-header">/);
    assert.match(html, /#all\[hidden\]\s*\{\s*display:\s*none\s*!important/);
    assert.match(html, new RegExp(`data-auth-role="student" data-auth-course="${course}" data-auth-login="/portal-academico/"`));
    assert.match(html, /href="\/portal-academico\/"[^>]*>Mis cursos<\/a>/);
    assert.match(html, /href="\/">Sitio web<\/a>/);
    assert.equal((html.match(/id="cerrar-sesion"/g) || []).length, 1);
    assert.equal((html.match(/onclick="cerrarSesion\(\)"/g) || []).length, 1);
    for (const id of ['auth-guard-status', 'auth-guard-message', 'auth-guard-retry', `toggle-sidebar-${course}`, `aside-nav-curso-${course}-container`, 'breadcrumbs', 'content', 'btn-prev', 'btn-next']) assert.ok(html.includes(`id="${id}"`), id);
    if (old.includes('id="usuario-curso"')) assert.ok(html.includes('id="usuario-curso"'));
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.ok(!html.includes(`id="${id}"`));
    assert.match(html, /<footer class="btn-course">/);
    assert.deepEqual(tags(html).filter(tag => !tag.includes('/js/academico/progress-view.js')), tags(old));
    assert.equal(courseWithoutHeaderChanges(html, course), courseWithoutHeaderChanges(old, course));
    assert.ok(html.includes('/css/core/tokens.css') && html.includes('/css/components/academic-header.css'));
  }
});

test('portal conserva presentación pública y cabecera académica inicialmente oculta', () => {
  const html = read('portal-academico/index.html');
  assert.match(html, /id="academic-header" hidden/);
  assert.match(html, /id="portal-courses" hidden/);
  assert.equal((html.match(/id="portal-logout"/g) || []).length, 1);
  assert.match(html, /href="\/portal-academico\/" aria-current="page">Mis cursos<\/a>/);
  for (const id of ['portal-public-header', 'header-comm-container', 'header-nav-main-container', 'portal-public-footer', 'footer-main-container', 'footer-copyright-container']) assert.ok(html.includes(`id="${id}"`));
  const css = read('css/components/academic-header.css');
  assert.match(css, /\.academic-header\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(css, /fontawesome|position\s*:\s*(?:sticky|fixed)/i);
});

test('verificación pendiente, sesión válida y sesión ausente', async () => {
  const pending = deferred(), e = environment(() => pending.promise);
  publicView(e); pending.resolve(session()); await flush(); academicView(e);
  assert.deepEqual(e.cards.filter(card => !card.hidden).map(card => card.dataset.course), ['iot']);
  const absent = environment(() => Promise.resolve({ ok: false, type: 'absent' })); await flush(); publicView(absent);
});

test('expiración, cambio entre pestañas y pérdida de derechos restauran presentación pública', async () => {
  for (const transition of [e => { e.setNow(Date.parse('2100-01-01T00:00:00Z')); e.timers[0](); }, e => e.handlers.storage({ key: 'quynza-session-generation-student', oldValue: 'g1', newValue: 'g2' }), e => e.lose('rights')]) {
    const e = environment(() => Promise.resolve(session())); await flush(); academicView(e); transition(e); publicView(e);
  }
});

test('cierre confirmado o incierto restaura la vista pública y conserva el resultado', async () => {
  for (const [result, text] of [[{ ok: true, remoteRevoked: true }, 'cerrada'], [{ ok: false, type: 'timeout' }, 'No se pudo confirmar']]) {
    const e = environment(() => Promise.resolve(session()), result); await flush();
    await e.nodes['portal-logout'].handlers.click(); publicView(e);
    assert.deepEqual(e.calls.slice(0, 2).map(call => call[0]), ['block', 'logout']);
    assert.ok(e.nodes['portal-status'].textContent.includes(text));
  }
});

test('contratos de seguridad y carga compartida permanecen intactos', () => {
  for (const p of ['js/api_client.js', 'js/auth_session.js', 'js/auth_guard.js', 'js/logout_student.js', 'js/load_html_created.js']) assert.equal(read(p), withAuthorizedChanges(p, before(p)), p);
  assert.match(read('js/academico/portal.js'), /QuynzaSession\.getSession\(role\)/);
  assert.match(read('js/academico/portal.js'), /result\.courseIds\.includes\(card\.dataset\.course\)/);
});
