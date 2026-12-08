// Contratos estáticos de GEN-03.E; requiere Git y las referencias fdb26cc y 4443844.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { withAuthorizedChanges } = require('./helpers/gen-03i4-historical.cjs');
const root = path.resolve(__dirname, '..');
const frontend = 'src/frontend/';
const base = 'fdb26cc';
const courses = ['micropython', 'iot', 'logica'];
const page = course => `products/curso_${course}/contenido/index.html`;
const read = p => fs.readFileSync(path.join(root, frontend, p), 'utf8').replace(/\r\n/g, '\n');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
const before = p => git('show', `${base}:${frontend}${p}`).replace(/\r\n/g, '\n');
const lines = text => text.trim().split('\n').filter(Boolean);
const scripts = html => [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)].map(m => m[0]);
const shared = ['academic-header', 'academic-sidebar', 'academic-lesson', 'academic-classroom'];

test('las tres aulas comparten estructura y conservan sus contratos HTML', () => {
  for (const course of courses) {
    const html = read(page(course)), old = before(page(course));
    assert.match(html, /<body class="academic-learning">/);
    assert.match(html, /<div class="div-content academic-classroom">/);
    assert.match(html, new RegExp(`class="academic-sidebar-toggle" id="toggle-sidebar-${course}"[^>]*aria-controls="aside-nav-curso-${course}-container" aria-expanded="true"`));
    assert.match(html, new RegExp(`class="academic-sidebar" id="aside-nav-curso-${course}-container"`));
    assert.match(html, /id="content-curso" class="academic-lesson"/);
    for (const id of ['auth-guard-status', 'auth-guard-message', 'auth-guard-retry', 'all', 'cerrar-sesion', `toggle-sidebar-${course}`, `aside-nav-curso-${course}-container`, 'content-curso', 'heading-breadcrumbs', 'breadcrumbs', 'content', 'btn-prev', 'btn-next']) {
      assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
    }
    assert.match(html, /#all\[hidden\]\s*\{\s*display:\s*none\s*!important/);
    assert.match(html, new RegExp(`data-auth-role="student" data-auth-course="${course}" data-auth-login="/portal-academico/"`));
    assert.match(html, /<div id="all" hidden>\s*<header class="academic-header">/);
    assert.match(html, /onclick="cerrarSesion\(\)"/);
    assert.deepEqual(scripts(html).filter(tag => !tag.includes('/js/academico/progress-view.js')), scripts(old));
    for (const component of shared) assert.equal(html.split(`/css/components/${component}.css`).length - 1, 1, component);
    for (const legacy of ['style.default.clean.css', 'style.sections.css', 'style.navbar.css', 'bootstrap.min.css']) assert.ok(html.includes(legacy), legacy);
    assert.equal(html.includes('/css/components/academic-editor.css'), course === 'micropython');
    for (const token of ['skulpt.min.js', 'skulpt-stdlib.js', 'ace/1.23.4/ace.js', '/js/skulpt_runner.js']) assert.equal(html.includes(token), course === 'micropython', token);
    assert.equal(html.includes('id="usuario-curso"'), course !== 'micropython');
    if (course !== 'micropython') assert.match(html, /id="usuario-curso" class="user-label"/);

    // Sólo se permiten las clases y hojas de presentación incorporadas en esta fase.
    const current = html.replace('data-auth-login="/portal-academico/"', `data-auth-login="/products/curso_${course}/login.html"`)
      .replace('<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>', `<a href="/products/curso_${course}/login.html">Cambiar de cuenta</a>`)
      .replace(/^[ \t]*<script src="\/js\/academico\/progress-view\.js"><\/script>\n/gm, '').replace(/^[ \t]*<link rel="stylesheet" href="\/css\/components\/academic-progress\.css">\n/gm, '');
    const normalized = course === 'micropython'
      ? current.replace('/css/components/academic-classroom.css', '/css/pages/course-micropython.css')
      : current.replace(/^[ \t]*<link rel="stylesheet" href="\/css\/components\/academic-(?:sidebar|lesson|classroom)\.css">\n/gm, '')
        .replace('<body class="academic-learning">', '<body>')
        .replace('class="div-content academic-classroom"', 'class="div-content"')
        .replace(`type="button" class="academic-sidebar-toggle" id="toggle-sidebar-${course}"`, `type="button" id="toggle-sidebar-${course}"`)
        .replace(`class="academic-sidebar" id="aside-nav-curso-${course}-container"`, `id="aside-nav-curso-${course}-container"`)
        .replace('id="content-curso" class="academic-lesson"', 'id="content-curso"');
    assert.equal(normalized, old, course);
  }
});

test('la distribución se extrae una sola vez y los recursos mantienen desbordamiento local', () => {
  const layout = read('css/components/academic-classroom.css');
  const lesson = read('css/components/academic-lesson.css');
  const sidebar = read('css/components/academic-sidebar.css');
  assert.equal(layout, before('css/pages/course-micropython.css'));
  assert.ok(!fs.existsSync(path.join(root, frontend, 'css/pages/course-micropython.css')));
  for (const p of ['css/components/academic-header.css', 'css/components/academic-sidebar.css', 'css/components/academic-lesson.css', 'css/components/academic-editor.css']) {
    assert.doesNotMatch(read(p), /grid-template-columns:\s*288px\s+minmax\(0,\s*1fr\)/);
    assert.doesNotMatch(read(p), /\.academic-classroom\b|grid-area:\s*(?:toggle|sidebar|lesson)\b/);
  }
  assert.match(layout, /grid-template-columns:\s*288px\s+minmax\(0,\s*1fr\)/);
  assert.match(layout, /:has\(\.academic-sidebar\.is-collapsed\)[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(layout, /@media\s*\(max-width:\s*992px\)/);
  assert.match(sidebar, /\.academic-sidebar\.is-collapsed\s*\{\s*display:\s*none/);
  for (const token of ['#usuario-curso', 'overflow-wrap: anywhere', 'table', 'math', 'img', 'iframe', 'video', 'pre', '[role="alert"]', '.alert', ':focus-visible']) assert.ok(lesson.includes(token), token);
  assert.match(lesson, /overflow-x:\s*auto/);
  assert.match(lesson, /\.academic-lesson a\s*\{/);
  for (const css of [layout, sidebar, lesson]) assert.doesNotMatch(css, /overflow-x:\s*(?:hidden|clip)/);
});

test('loaders y servicios conservan sesión, navegación, concurrencia y progreso', () => {
  for (const course of ['iot', 'logica']) {
    const loader = read(`js/loader_${course}.js`);
    for (const token of ['QuynzaAuthGuard.ready()', 'authorizedStudent()', 'QuynzaCourseData.load(', 'ProgresoState.init(', 'ultima_leccion', 'loadInitialLesson', 'lessonRequest', 'history.pushState', 'onpopstate', 'onLessonChange', 'toggleCompletado', 'btn-completar', 'aria-expanded', 'data-lesson', 'usuario-curso', 'btnPrev.style.visibility = "hidden"', 'btnNext.style.visibility = "hidden"']) assert.ok(loader.includes(token), `${course}: ${token}`);
  }
  assert.deepEqual(lines(git('diff', '--name-only', base, '7762fd6', '--', `${frontend}js`)), []);
  for (const p of ['js/api_client.js', 'js/auth_session.js', 'js/auth_guard.js', 'js/course_data.js', 'js/progreso_api.js', 'js/sidebar_nav.js']) assert.equal(read(p), withAuthorizedChanges(p, before(p)), p);
});

test('los currículos y fragmentos permanecen íntegros', () => {
  const dirs = courses.map(course => `${frontend}products/curso_${course}/contenido`);
  const expected = courses.map(course => frontend + page(course)).sort();
  const exercises = 'products/curso_micropython/contenido/ejercicios.html';
  assert.deepEqual(lines(git('diff', '--name-only', base, '4443844', '--', ...dirs)).sort(), expected);
  assert.deepEqual(lines(git('diff', '--name-only', base, '--', ...dirs)).sort(), [...expected, frontend + exercises].sort());
  assert.deepEqual(lines(git('ls-files', '--others', '--exclude-standard', '--', ...dirs)), []);

  let authorized = git('show', `4443844:${frontend}${exercises}`).replace(/\r\n/g, '\n');
  for (const [oldValue, newValue] of [
    ['data-auth-login="/products/curso_micropython/login.html"', 'data-auth-login="/portal-academico/"'],
    ['<a href="/products/curso_micropython/login.html">Cambiar de cuenta</a>', '<a href="/portal-academico/">Ir a Mis cursos; cerrar sesión allí para cambiar de cuenta</a>']
  ]) {
    assert.equal(authorized.split(oldValue).length - 1, 1, oldValue);
    authorized = authorized.replace(oldValue, newValue);
  }
  assert.equal(read(exercises), authorized, exercises);
});
