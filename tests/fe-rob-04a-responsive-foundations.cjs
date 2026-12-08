const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8');
const css = p => read(p).replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (source, selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(new RegExp('(?:^|})\\s*' + escaped + '\\s*\\{([^{}]*)\\}', 'm'));
  assert.ok(match, `Falta ${selector}`);
  return match[1];
};
const base = css('css/style.default.clean.css');
const sections = css('css/style.sections.css');
const navbar = css('css/style.navbar.css');
let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`OK ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}

test('mínimos de los hijos de Grid y Flex', () => {
  assert.match(rule(base, 'main'), /display\s*:\s*grid\s*;/);
  assert.match(rule(base, '.main'), /min-width\s*:\s*0\s*;/);
  assert.match(rule(sections, '#content-curso'), /min-width\s*:\s*0\s*;/);
  assert.match(rule(sections, '#content-curso'), /max-width\s*:\s*1000px\s*;/);
});
test('imágenes compartidas conservan límite y proporción', () => {
  const image = rule(base, '.image-container img');
  assert.match(image, /max-width\s*:\s*50%\s*;/);
  assert.match(image, /height\s*:\s*auto\s*;/);
  assert.match(rule(sections, '#courses img'), /width\s*:\s*150px\s*;/);
});
test('sin ocultación horizontal global en hojas propias', () => {
  for (const sheet of [base, sections, navbar]) {
    for (const selector of ['html', 'body', 'html, body', 'body, html']) {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matches = sheet.matchAll(new RegExp('(?:^|})\\s*' + escaped + '\\s*\\{([^{}]*)\\}', 'gm'));
      for (const match of matches) assert.doesNotMatch(match[1], /overflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i);
    }
  }
});
test('viewport, recursos y controles académicos representativos', () => {
  for (const file of ['index.html', 'contact/index.html', 'admin/dashboard_admin.html', ...['iot', 'logica', 'micropython'].map(c => `products/curso_${c}/contenido/index.html`)]) {
    const html = read(file);
    assert.match(html, /<meta\s+name="viewport"\s+content="width=device-width, initial-scale=1"\s*\/?\s*>/i, file);
    const previous = file === 'index.html' ? '0531971' : file === 'contact/index.html' ? 'dbe3473' : null;
    const resourceHtml = previous ? execFileSync('git', ['show', `${previous}:src/frontend/${file}`], { cwd: root, encoding: 'utf8' }) : html;
    for (const resource of ['bootstrap/3.4.1/css/bootstrap.min.css', '/css/style.default.clean.css', '/css/style.sections.css', '/css/style.navbar.css']) assert.ok(resourceHtml.includes(resource), `${file}: ${resource}`);
  }
  for (const course of ['iot', 'logica', 'micropython']) {
    const html = read(`products/curso_${course}/contenido/index.html`);
    for (const token of ['data-auth-role="student"', `/js/loader_${course}.js`, '/js/sidebar_nav.js', `aria-controls="aside-nav-curso-${course}-container"`]) assert.ok(html.includes(token), `${course}: ${token}`);
  }
});
test('se conserva la transición académica existente', () => {
  assert.match(navbar, /@media\s*\(max-width:\s*992px\)/);
});
console.log('Comprobaciones estáticas: no verifican renderizado ni compatibilidad real.');
process.exitCode = failures ? 1 : 0;
