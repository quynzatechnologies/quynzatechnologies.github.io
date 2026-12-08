// Contratos estáticos de GEN-03.D; requiere los commits 41e1c00 y d3f697c y Git.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { withAuthorizedChanges } = require('./helpers/gen-03i4-historical.cjs');
const root = path.resolve(__dirname, '..');
const frontend = 'src/frontend/';
const page = 'products/curso_micropython/contenido/index.html';
const base = '41e1c00';
const read = p => fs.readFileSync(path.join(root, frontend, p), 'utf8').replace(/\r\n/g, '\n');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
const before = p => git('show', `${base}:${frontend}${p}`).replace(/\r\n/g, '\n');
const scripts = s => [...s.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)].map(m => m[0]);
const sheets = ['css/components/academic-sidebar.css', 'css/components/academic-lesson.css', 'css/components/academic-editor.css', 'css/components/academic-classroom.css'];

test('estructura, alcance y scripts del aula', () => {
  const html = read(page);
  assert.match(html, /<body class="academic-learning">/);
  assert.match(html, /<div id="all" hidden>\s*<header class="academic-header">/);
  assert.match(html, /#all\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(html, /data-auth-role="student" data-auth-course="micropython" data-auth-login="\/portal-academico\/"/);
  for (const id of ['toggle-sidebar-micropython', 'aside-nav-curso-micropython-container', 'heading-breadcrumbs', 'breadcrumbs', 'content-curso', 'content', 'btn-prev', 'btn-next']) {
    assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  }
  assert.match(html, /aria-controls="aside-nav-curso-micropython-container" aria-expanded="true"/);
  assert.deepEqual(scripts(html).filter(tag => !tag.includes('/js/academico/progress-view.js')), scripts(before(page)));
  for (const sheet of sheets) {
    assert.equal(html.split(`href="/${sheet}"`).length - 1, 1, sheet);
    assert.ok(html.indexOf(`href="/${sheet}"`) > html.indexOf('href="/css/components/academic-header.css"'));
    const css = read(sheet).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const block of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
      const selector = block[1].trim();
      if (selector.startsWith('@')) continue;
      for (const part of selector.split(/,\s*\n/)) assert.match(part.trim(), /^\.academic-learning\b/, `${sheet}: ${part}`);
    }
  }
  for (const course of ['iot', 'logica']) {
    const other = read(`products/curso_${course}/contenido/index.html`);
    for (const sheet of [sheets[0], sheets[1], sheets[3]]) assert.ok(other.includes(sheet), sheet);
    assert.ok(!other.includes(sheets[2]));
  }
});

test('menú, selección, expansión, foco y finalización conservan sus contratos', () => {
  const loader = read('js/loader_micropython.js'), nav = read('js/sidebar_nav.js');
  for (const token of ['toctree-l${level}', 'has-submenu', 'submenu-toggle', 'data' + 'set.lesson', 'aria-expanded', 'aria-controls', 'btn-completar', 'toggleCompletado', 'btnPrev.style.visibility = "hidden"', 'btnNext.style.visibility = "hidden"']) assert.ok(loader.includes(token), token);
  for (const token of ['aria-current', 'aria-expanded', 'submenu.hidden', 'container.inert', 'button.focus()', 'classList.toggle("open"', 'classList.toggle("active"']) assert.ok(nav.includes(token), token);
  const css = read(sheets[0]);
  for (const token of ['.toctree-l1', '.has-submenu', '.submenu-toggle', '.open', '.active', '.completed', '[hidden]', ':focus-visible', '.is-collapsed']) assert.ok(css.includes(token), token);
  assert.match(css, /white-space:\s*normal/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});

test('recursos, editor, navegación y seguridad son los de referencia', () => {
  const unchanged = ['js/loader_micropython.js', 'js/sidebar_nav.js', 'js/skulpt_runner.js', 'js/api_client.js', 'js/auth_session.js', 'js/auth_guard.js', 'js/course_data.js', 'js/progreso_api.js', 'js/progreso_state.js', 'js/logout_student.js'];
  for (const p of unchanged) {
    assert.equal(git('show', `d3f697c:${frontend}${p}`).replace(/\r\n/g, '\n'), before(p), p);
    if (!['js/loader_micropython.js', 'js/progreso_state.js'].includes(p)) assert.equal(read(p), withAuthorizedChanges(p, before(p)), p);
  }
  const html = read(page), loader = read(unchanged[0]);
  for (const token of ['skulpt.min.js', 'skulpt-stdlib.js', 'ace/1.23.4/ace.js', '/js/skulpt_runner.js']) assert.ok(html.includes(token), token);
  for (const token of ['ace.edit(', 'skulptRunner.ejecutar(', 'navigator.clipboard.writeText', 'ide-python-fallback', 'lessonRequest', 'history.pushState', 'onpopstate', 'onLessonChange', 'loadInitialLesson']) assert.ok(loader.includes(token), token);
  const css = read(sheets[2]);
  for (const token of ['mini-ide-container', 'editor-python', 'mini-ide-buttons', 'ejecutar-btn', 'copiar-btn', 'copiar-feedback', 'output-python', 'ide-python-fallback']) assert.ok(css.includes(token), token);
});

test('alcance histórico de GEN-03.D entre sus referencias', () => {
  const dirs = ['src/frontend/products/curso_micropython/contenido', 'src/frontend/products/curso_iot', 'src/frontend/products/curso_logica'];
  const changed = git('diff', '--name-only', base, 'd3f697c', '--', ...dirs).trim().split('\n').filter(Boolean);
  assert.deepEqual(changed, [frontend + page]);
  assert.equal(git('ls-files', '--others', '--exclude-standard', '--', ...dirs).trim(), '');
});

test('distribución adaptable, lectura y desbordamiento localizado', () => {
  const layout = read(sheets[3]), sidebar = read(sheets[0]), lesson = read(sheets[1]), editor = read(sheets[2]);
  assert.match(layout, /grid-template-columns:\s*288px\s+minmax\(0,\s*1fr\)/);
  assert.match(layout, /:has\(\.academic-sidebar\.is-collapsed\)[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(layout, /@media\s*\(max-width:\s*992px\)/);
  assert.match(sidebar, /\.academic-sidebar\.is-collapsed\s*\{\s*display:\s*none/);
  for (const token of ['.wy-breadcrumbs', '#heading-breadcrumbs', '#btn-prev', '#btn-next', '#btn-completar', 'table', 'math', 'iframe', 'video', 'pre', '[role="alert"]', ':focus-visible']) assert.ok(lesson.includes(token), token);
  assert.match(lesson, /overflow-x:\s*auto/);
  assert.match(editor, /overflow:\s*auto/);
  for (const css of [layout, sidebar, lesson, editor]) assert.doesNotMatch(css, /overflow-x:\s*(?:hidden|clip)/);
});
