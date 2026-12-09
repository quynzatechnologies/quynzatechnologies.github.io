// GEN-03.G: pruebas aisladas y comparaciones con el commit anterior; sin backend.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { withAuthorizedChanges } = require('./helpers/gen-03i4-historical.cjs');
const repo = path.resolve(__dirname, '..');
const root = path.join(repo, 'src/frontend');
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const before = p => execFileSync('git', ['show', '4443844:src/frontend/' + p], { cwd: repo, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const courses = ['logica', 'micropython', 'iot'];
const portal = '/portal-academico/';
const flush = () => new Promise(resolve => setImmediate(resolve));
const identity = rights => ({ ok: true, user: { id: 'u', username: 'alumno' }, courseIds: rights, expiresAt: '2099-01-01T00:00:00Z', generation: 'g1' });

test('presentaciones, registro anterior y aulas conservan sus rutas y contratos', () => {
  const index = read('portal-academico/index.html');
  assert.doesNotMatch(index, /portal-legacy|Registro o activación por curso/);
  for (const course of courses) {
    const base = `products/curso_${course}/`;
    const html = read(base + 'index.html');
    assert.equal(html, before(base + 'index.html').replace(`href="/products/curso_${course}/login.html">Acceso para estudiantes`, 'href="/portal-academico/">Acceso para estudiantes'));
    assert.ok(!index.includes(`href="/products/curso_${course}/login.html"`));
    const registration = read(base + 'login.html');
    assert.match(registration, /http-equiv="refresh" content="0; url=\/portal-academico\/"/);
    assert.doesNotMatch(registration, /<form\b|<script\b/i);
    assert.ok(!fs.existsSync(path.join(root, `js/login_${course}.js`)));
    for (const page of course === 'micropython' ? ['index.html', 'ejercicios.html'] : ['index.html']) {
      const file = base + 'contenido/' + page, html = read(file);
      assert.ok(html.includes(`data-auth-course="${course}" data-auth-login="${portal}"`));
      assert.ok(html.includes('<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>'));
      const restored = html.replace('data-auth-login="/portal-academico/"', `data-auth-login="/products/curso_${course}/login.html"`)
        .replace('<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>', `<a href="/products/curso_${course}/login.html">Cambiar de cuenta</a>`);
      assert.equal(restored, before(file), file);
    }
  }
  assert.equal(read('products/curso_ia/index.html'), before('products/curso_ia/index.html'));
});

test('guardas, controladores y contenido ajeno a los enlaces permanecen íntegros', () => {
  for (const p of ['js/auth_guard.js', 'js/auth_session.js', 'js/logout_student.js', 'js/api_client.js', 'js/course_data.js', 'js/progreso_api.js', 'js/progreso_state.js', ...courses.map(c => `js/loader_${c}.js`)]) assert.equal(read(p), withAuthorizedChanges(p, before(p)), p);
  const changed = execFileSync('git', ['diff', '--name-only', '4443844', '--', ...courses.map(c => `src/frontend/products/curso_${c}/contenido`)], { cwd: repo, encoding: 'utf8' }).trim().split('\n').filter(Boolean).sort();
  const allowed = [...courses.map(c => `src/frontend/products/curso_${c}/contenido/index.html`), 'src/frontend/products/curso_micropython/contenido/ejercicios.html'].sort();
  assert.deepEqual(changed, allowed);
  // El alcance administrativo de G se conserva entre sus referencias originales.
  assert.equal(execFileSync('git', ['diff', '--name-only', '4443844', '4fa789b342c2b50597c171c3bbaebb817c6654d1', '--', 'src/frontend/admin'], {cwd:repo,encoding:'utf8'}).trim(), '');
  // La referencia fija incorpora GEN-04.A/B; el registro fijo aplica los cambios
  // autorizados posteriores y conserva la comparación integral del directorio.
  const baseline = '86d66f4f6b4d97a28a2f8773190f04e5f7bfa162';
  const dir = 'src/frontend/admin';
  const tracked = execFileSync('git', ['ls-tree','-r','-z','--name-only',baseline,'--',dir], {cwd:repo,encoding:'utf8'}).split('\0').filter(Boolean).sort();
  const current = execFileSync('git', ['ls-files','--cached','--others','--exclude-standard','-z','--',dir], {cwd:repo,encoding:'utf8'}).split('\0').filter(Boolean).sort();
  const authorized = require('./helpers/gen-04-admin-authorized.json');
  const added = Object.keys(authorized.added).sort();
  assert.deepEqual(added, ['src/frontend/admin/analytics.css', 'src/frontend/admin/courses.css']);
  assert.deepEqual(current, [...tracked, ...added].sort());
  const withGen04 = require('./helpers/gen-04-admin-historical.cjs');
  for (const file of tracked) {
    const previous = execFileSync('git',['show',baseline+':'+file],{cwd:repo,encoding:'utf8'}).replace(/\r\n/g,'\n');
    assert.equal(read(file.slice('src/frontend/'.length)), withGen04(file, previous), file);
  }
  for (const file of added) assert.equal(read(file.slice('src/frontend/'.length)), authorized.added[file], file);
  for (const c of courses) {
    const js = read(`js/loader_${c}.js`);
    for (const token of ['updatePrevNext', 'loadInitialLesson', 'onpopstate']) assert.ok(js.includes(token), c + ': ' + token);
  }
});

function portalEnv({ query = '', blocked = false, result = { ok: false, type: 'absent' } } = {}) {
  const ids = ['portal-login', 'portal-username', 'portal-password', 'portal-courses', 'portal-course-intro', 'portal-empty', 'portal-status', 'portal-retry', 'portal-logout', 'portal-login-layout', 'dashboard-title', 'academic-header', 'portal-public-header', 'portal-public-footer'];
  const nodes = Object.fromEntries(ids.map(id => [id, { hidden: false, value: '', handlers: {}, addEventListener(n, f) { this.handlers[n] = f; }, setAttribute() {}, focus() {} }]));
  for (const id of ['portal-register', 'portal-register-course', 'portal-register-code', 'portal-register-username', 'portal-register-password', 'portal-register-confirm', 'portal-show-register', 'portal-show-login']) nodes[id] = { hidden: false, value: '', handlers: {}, addEventListener(n, f) { this.handlers[n] = f; }, setAttribute() {}, focus() {} };
  const cards = courses.map(course => ({ dataset: { course }, hidden: true }));
  nodes['portal-login'].querySelector = () => ({});
  nodes['portal-register'].querySelector = () => ({});
  nodes['portal-courses'].querySelectorAll = () => cards;
  const calls = [], handlers = {}, document = { getElementById: id => nodes[id], addEventListener() {}, hidden: false };
  const location = { pathname: portal, search: query, hash: '#contenido', reload() {} };
  const window = { location, URLSearchParams, history: { state: null, replaceState(_s, _t, url) { calls.push(['replaceState', url]); } },
    QuynzaSession: {
      isBlocked: () => blocked, generation: () => ({ ok: true, value: 'g1' }),
      invalidate: () => calls.push(['invalidate']), block: () => { blocked = true; calls.push(['block']); },
      getSession: async () => { calls.push(['getSession']); return result; },
      logout: async () => { calls.push(['logout']); return { ok: true, remoteRevoked: true }; }
    },
    QuynzaAcademicDashboard: { create: () => ({ start() {}, stop() {} }) },
    addEventListener(n, f) { handlers[n] = f; }, setTimeout() {}, clearTimeout() {}
  };
  vm.runInNewContext(read('js/academico/portal.js'), { window, document, Date, Number, String });
  return { nodes, cards, calls, handlers };
}

test('avisos de cierre se consumen una vez sin modificar la comprobación ni el bloqueo', async () => {
  for (const [value, expected] of [['confirmed', /informó un cierre de sesión confirmado/], ['uncertain', /No se pudo confirmar el cierre remoto/]]) {
    const e = portalEnv({ query: '?keep=1&logout=' + value });
    await flush();
    assert.match(e.nodes['portal-status'].textContent, expected);
    assert.deepEqual(e.calls[0], ['replaceState', '/portal-academico/?keep=1#contenido']);
    assert.ok(e.calls.some(c => c[0] === 'getSession'));
    assert.ok(!e.calls.some(c => c[0] === 'block' || c[0] === 'logout'));
    await e.nodes['portal-retry'].handlers.click();
    assert.match(e.nodes['portal-status'].textContent, /Inicia sesión para acceder/);
    const locked = portalEnv({ query: '?logout=' + value, blocked: true });
    await flush();
    assert.equal(locked.nodes['portal-courses'].hidden, true);
    assert.equal(locked.nodes['portal-login'].hidden, false);
    assert.ok(!locked.calls.some(c => c[0] === 'getSession' || c[0] === 'logout'));
    assert.match(locked.nodes['portal-status'].textContent, value === 'confirmed' ? /bloqueada/ : /No se pudo confirmar/);
    const active = portalEnv({ query: '?logout=' + value, result: identity(['iot']) });
    await flush();
    assert.equal(active.nodes['portal-courses'].hidden, false);
    assert.deepEqual(active.cards.filter(c => !c.hidden).map(c => c.dataset.course), ['iot']);
  }
  const invalid = portalEnv({ query: '?logout=forged' }); await flush();
  assert.ok(!invalid.calls.some(c => c[0] === 'replaceState'));
  assert.match(invalid.nodes['portal-status'].textContent, /Inicia sesión para acceder/);
});

function guardEnv(result) {
  const nodes = Object.fromEntries(['all', 'auth-guard-status', 'auth-guard-message', 'auth-guard-retry'].map(id => [id, { hidden: false, addEventListener() {} }]));
  const redirects = [], handlers = {};
  const document = { documentElement: { dataset: { authRole: 'student', authCourse: 'iot', authLogin: portal } }, getElementById: id => nodes[id], addEventListener(n, f) { handlers[n] = f; } };
  const window = { location: { replace: url => redirects.push(url) }, addEventListener() {}, QuynzaSession: {
    invalidate() {}, isBlocked: () => false, getSession: async () => result, generation: () => ({ ok: true, value: 'g1' })
  } };
  vm.runInNewContext(read('js/auth_guard.js'), { window, document, Date, Number, Promise, Object, Array });
  return { nodes, redirects, guard: window.QuynzaAuthGuard, start: () => handlers.DOMContentLoaded() };
}

test('pérdida o expiración conduce al portal; sin derechos el aula sigue cerrada', async () => {
  for (const session of [{ ok: false, type: 'absent' }, { ...identity(['iot']), expiresAt: '2000-01-01T00:00:00Z' }, { ...identity(['iot']), generation: 'other' }]) {
    const e = guardEnv(session); e.start(); await flush();
    assert.equal(e.nodes.all.hidden, true); assert.deepEqual(e.redirects, [portal]);
  }
  const e = guardEnv(identity(['logica'])); e.start(); await flush();
  assert.equal(e.nodes.all.hidden, true); assert.deepEqual(e.redirects, []);
  assert.match(e.nodes['auth-guard-message'].textContent, /no tiene acceso/);
  assert.equal(e.guard.isAuthorized(), false); assert.equal(e.guard.hasCourseAccess('iot'), false);
});

test('cierre de aula bloquea de inmediato y comunica solo el resultado informado', async () => {
  for (const [result, suffix] of [[{ ok: true, remoteRevoked: true }, 'confirmed'], [{ ok: false }, 'uncertain']]) {
    const calls = [], win = { QuynzaSession: { block: () => calls.push('block'), logout: async () => { calls.push('logout'); return result; } }, QuynzaAuthGuard: { block: () => calls.push('guard') }, location: { replace: url => calls.push(url) } };
    vm.runInNewContext(read('js/logout_student.js'), { window: win, document: { documentElement: { dataset: { authLogin: portal } } } });
    await win.cerrarSesion();
    assert.deepEqual(calls, ['block', 'guard', 'logout', portal + '?logout=' + suffix]);
  }
});

test('sin destinos de retorno arbitrarios ni almacenamiento adicional', () => {
  for (const file of ['js/academico/portal.js', 'js/auth_guard.js', 'js/logout_student.js', 'portal-academico/index.html']) {
    const text = read(file);
    assert.doesNotMatch(text, /returnTo|sessionStorage|localStorage/i, file);
  }
  const script = read('js/academico/portal.js');
  assert.doesNotMatch(script, /location\.(?:href|assign|replace)\s*[(=]/);
  assert.match(script, /params\.delete\("logout"\)/);
});
