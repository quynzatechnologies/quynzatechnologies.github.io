const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', 'src', 'frontend', p), 'utf8');
const courses = ['iot', 'logica', 'micropython'];
let failures = 0;
function test(name, fn) {
  try { fn(); console.log('OK ' + name); }
  catch (error) { failures++; console.error('FAIL ' + name, error); }
}
function label(html, id) {
  assert.equal((html.match(new RegExp(`\\bid="${id}"`, 'g')) || []).length, 1, id);
  assert.match(html, new RegExp(`<label\\b[^>]*\\bfor="${id}"[^>]*>[^<]+</label>`));
}
test('etiquetas de ingreso, registro y filtros', () => {
  const portal = read('portal-academico/index.html');
  for (const id of ['portal-username', 'portal-password', 'portal-register-course', 'portal-register-code', 'portal-register-username', 'portal-register-password', 'portal-register-confirm']) label(portal, id);
  const admin = read('admin/login_admin.html');
  for (const id of ['admin-usuario', 'admin-contraseña']) label(admin, id);
  assert.match(admin, /id="admin-login-error" role="alert"/);
  const messages = read('admin/messages_admin.html');
  for (const id of ['search-input', 'filter-subject', 'filter-date-from', 'filter-date-to']) {
    assert.match(messages, new RegExp(`<label for="${id}">`));
    assert.equal((messages.match(new RegExp(`\\bid="${id}"`, 'g')) || []).length, 1);
  }
  const nav = read('html/nav_header_main.html');
  assert.doesNotMatch(nav, /id="navbar-search"/);
  for (const id of ['q-nav-products', 'q-nav-services', 'q-nav-courses', 'q-nav-about']) {
    assert.match(nav, new RegExp(`<summary[^>]*aria-label="[^"]+"[^>]*aria-controls="${id}"`));
  }
});
test('foco visible y reduccion selectiva en estilos', () => {
  const sections = read('css/style.sections.css');
  assert.match(sections, /#blog-post \.textbox input:focus\s*\{[^}]*outline:\s*2px solid/s);
  for (const file of ['css/style.sections.css', 'css/style.navbar.css', 'css/style.default.clean.css']) {
    const css = read(file);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.doesNotMatch(css, /\*\s*\{[^}]*animation-duration/s);
  }
});
test('referencia 9795d83: registro evitaba ocultar el foco', () => {
  for (const reduced of [false, true]) for (const inside of [false, true]) {
    let click, duration, focused = 0;
    const active = {}, panel = { contains: node => node === active && inside };
    const toggle = { focus: () => focused++ };
    const document = { readyState: 'complete', activeElement: active,
      getElementById: id => id === 'toggle-register' ? toggle : id === 'register-form-container' ? panel : null };
    const window = { matchMedia: query => { assert.equal(query, '(prefers-reduced-motion: reduce)'); return { matches: reduced }; } };
    const $ = selector => selector === '#toggle-register' ? { click: fn => { click = fn; } } :
      { slideToggle: (...args) => { duration = args; } };
    vm.runInNewContext(require('./helpers/gen-03i4-r2-historical.cjs')('js/load_html_created.js'), { window, document, $, console });
    let prevented = 0; click({ preventDefault() { prevented++; } });
    assert.equal(prevented, 1); assert.equal(focused, inside ? 1 : 0);
    assert.deepEqual(duration, reduced ? [0] : []);
  }
});
test('desplazamiento consulta preferencia y protege continuaciones', () => {
  for (const course of courses) {
    const source = read(`js/loader_${course}.js`);
    const expression = source.match(/behavior: (\(window\.matchMedia[^\n]*?\? "instant" : "smooth")/);
    assert.ok(expression, course);
    for (const reduced of [false, true]) {
      const result = vm.runInNewContext(expression[1], { window: { matchMedia: () => ({ matches: reduced }) } });
      assert.equal(result, reduced ? 'instant' : 'smooth');
    }
    assert.equal(vm.runInNewContext(expression[1], { window: {} }), 'smooth');
    assert.match(source, /if \(!current\(\)\) return;\s*preserveContentFocus\(\);/);
    assert.match(source, /content\.contains\(document\.activeElement\)/);
  }
});
test('tabla administrativa conserva foco solo al reemplazarlo', () => {
  const source = read('admin/js/messages_admin.js');
  assert.match(source, /container\.contains\(document\.activeElement\)[\s\S]*?getElementById\("refresh-messages"\)\.focus\(\)/);
  assert.match(read('admin/messages_admin.html'), /<button id="refresh-messages" type="button"/);
  const sidebar = read('js/sidebar_nav.js');
  assert.match(sidebar, /submenu\.contains\(document\.activeElement\).*button\.focus\(\)/);
  assert.match(sidebar, /aria-expanded/);
});
test('reemplazo de tabla solo mueve el foco situado dentro', () => {
  for (const inside of [false, true]) {
    let focused = 0, replaced = 0;
    const active = {}, container = { contains: el => el === active && inside, replaceChildren: () => replaced++ };
    const document = { activeElement: active, getElementById: id => id === 'messages-container' ? container : { focus: () => focused++ },
      createElement: () => ({ textContent: '' }), addEventListener() {} };
    const context = { document, console }; vm.createContext(context);
    vm.runInContext(read('admin/js/messages_admin.js'), context);
    context.renderizarTabla([]);
    assert.equal(focused, inside ? 1 : 0); assert.equal(replaced, 1);
  }
});
console.log('Fixtures y comprobaciones estaticas; requieren validacion real en navegador.');
process.exitCode = failures ? 1 : 0;
