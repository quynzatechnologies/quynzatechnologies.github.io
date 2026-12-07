const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const clean = p => read(p).replace(/\/\*[\s\S]*?\*\//g, '');
const sections = clean('css/style.sections.css');
const navbar = clean('css/style.navbar.css');
const base = clean('css/style.default.clean.css');
let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`OK ${name}`); }
  catch (e) { failures++; console.error(`FAIL ${name}: ${e.message}`); }
}
function rule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = css.match(new RegExp(escaped + '\\s*\\{([^{}]*)\\}'));
  assert.ok(found, `Falta ${selector}`);
  return found[1];
}

// Garantías de la implementación actual; no comprueban renderizado.
test('distribución académica y transición conservada', () => {
  assert.match(navbar, /flex\s*:\s*0\s+0\s+320px/);
  assert.match(navbar, /@media\s*\(max-width:\s*992px\)/);
  assert.match(navbar, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)\s+auto/);
  assert.match(rule(sections, '#content-curso'), /min-width\s*:\s*0/);
  assert.match(rule(base, '.main'), /min-width\s*:\s*0/);
});
test('tablas, matemáticas, código y multimedia localizados', () => {
  assert.match(sections, /@media\s*\(max-width:\s*767px\)[\s\S]*?#content-curso #content table\s*\{[^}]*overflow-x\s*:\s*auto/);
  assert.match(rule(sections, '#content-curso #content math'), /overflow\s*:\s*auto/);
  assert.match(rule(sections, '#content-curso #content pre'), /overflow-x\s*:\s*auto/);
  assert.match(rule(sections, '#content-curso #content img'), /max-width\s*:\s*100%[\s\S]*height\s*:\s*auto/);
  assert.match(rule(sections, '#content-curso #content iframe[width="560"][height="315"]'), /aspect-ratio\s*:\s*16\s*\/\s*9/);
});
test('editor y controles pueden adaptarse', () => {
  assert.match(sections, /\.editor-python\s*\{[^}]*max-width\s*:\s*100%/);
  assert.match(rule(sections, '#content-curso .mini-ide-buttons'), /flex-wrap\s*:\s*wrap/);
  assert.match(rule(sections, '#content-curso .output-python'), /overflow-wrap\s*:\s*anywhere/);
  assert.match(rule(sections, '#content-curso .btn-course [role="navigation"]'), /flex-wrap\s*:\s*wrap/);
  assert.match(sections, /#content-curso #btn-completar/);
});
test('no se oculta el desbordamiento horizontal global', () => {
  for (const css of [base, sections, navbar]) {
    for (const match of css.matchAll(/(?:^|})\s*(?:html|body|html\s*,\s*body|body\s*,\s*html)\s*\{([^{}]*)\}/gm)) {
      assert.doesNotMatch(match[1], /overflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i);
    }
  }
});
test('documentos, accesibilidad y dependencias representativas', () => {
  for (const course of ['iot', 'logica', 'micropython']) {
    const html = read(`products/curso_${course}/contenido/index.html`);
    const loader = read(`js/loader_${course}.js`);
    for (const token of ['data-auth-role="student"', `data-auth-course="${course}"`, `aria-controls="aside-nav-curso-${course}-container"`, 'aria-expanded="true"', '/js/sidebar_nav.js', `/js/loader_${course}.js`, 'id="content"', 'id="btn-prev"', 'id="btn-next"']) assert.ok(html.includes(token), `${course}: ${token}`);
    for (const token of ['aria-label', 'aria-expanded', 'aria-controls', 'btn-completar', 'ProgresoState', 'updatePrevNext']) assert.ok(loader.includes(token), `${course}: ${token}`);
  }
  const nav = read('js/sidebar_nav.js');
  for (const token of ['aria-current', 'aria-expanded', 'container.inert', 'button.focus()', 'submenu.hidden']) assert.ok(nav.includes(token), token);
  const micro = read('products/curso_micropython/contenido/index.html');
  for (const token of ['skulpt@1.2.0', 'ace/1.23.4/ace.js', '/js/skulpt_runner.js', 'integrity=']) assert.ok(micro.includes(token), token);
  const loader = read('js/loader_micropython.js');
  for (const token of ['ace.edit(', 'skulptRunner.ejecutar(', 'editor-python', 'output-python']) assert.ok(loader.includes(token), token);
});

// Control histórico de alcance de FE-ROB-04.C, no una prohibición de cambios futuros.
test('alcance histórico: currículo y lógica sin cambios desde 2ee78bd', () => {
  execFileSync('git', ['diff', '--exit-code', '2ee78bd', '--', 'products/curso_iot', 'products/curso_logica', 'products/curso_micropython', 'js'], { cwd: root, stdio: 'pipe' });
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'products/curso_iot', 'products/curso_logica', 'products/curso_micropython', 'js'], { cwd: root, encoding: 'utf8' });
  assert.equal(untracked.trim(), '');
});
console.log('Inspección estática: no acredita funcionamiento ni presentación visual.');
process.exitCode = failures ? 1 : 0;
