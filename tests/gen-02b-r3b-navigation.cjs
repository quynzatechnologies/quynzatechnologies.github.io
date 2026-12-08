// Comprobaciones focalizadas de los catálogos y la navegación GEN-02.B-R3.B.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'src', 'frontend');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const groups = {
  products: ['/products/tractomula/', '/products/entrenadorlogica/', '/products/entrenadoresp32/'],
  services: ['/servicios/consultoria_ia/', '/servicios/consultoria_robotica/', '/servicios/sistemas_embebidos/', '/servicios/impresion_3d/', '/servicios/escaner_3d/'],
  courses: ['/products/curso_logica/', '/products/curso_micropython/', '/products/curso_iot/', '/products/curso_ia/'],
  about: ['/quehacemos/', '/quienessomos/']
};
const portal = ['/products/curso_logica/login.html', '/products/curso_micropython/login.html', '/products/curso_iot/login.html'];
const hrefs = html => [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
const target = href => path.join(root, href.replace(/^\//, ''), href.endsWith('/') ? 'index.html' : '');
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name, error); } }

test('enlaces principales y controles independientes, en orden', () => {
  const nav = read('html/nav_header_main.html');
  const main = ['/', '/products/', '/servicios/', '/cursos/', '/quienessomos/', '/contact/', '/portal-academico/'];
  let position = nav.indexOf('<div class="q-nav__links"');
  for (const href of main) { position = nav.indexOf(`href="${href}"`, position + 1); assert.ok(position >= 0, href); }
  for (const [id, links] of Object.entries(groups)) {
    const match = nav.match(new RegExp(`<details open><summary aria-label="[^"]+" aria-controls="q-nav-${id}"></summary><div class="q-nav__dropdown" id="q-nav-${id}">([\\s\\S]*?)</div></details>`));
    assert.ok(match, id);
    assert.deepEqual(hrefs(match[1]), links);
  }
  assert.doesNotMatch(nav, /role="(?:menu|menuitem|menubar)"/);
});
test('catálogos y accesos corresponden a documentos existentes', () => {
  for (const [file, expected] of Object.entries({
    'products/index.html': groups.products,
    'servicios/index.html': groups.services,
    'cursos/index.html': groups.courses,
    'portal-academico/index.html': ['/products/curso_logica/contenido/', '/products/curso_micropython/contenido/', '/products/curso_iot/contenido/']
  })) {
    const html = read(file);
    for (const href of expected) { assert.ok(hrefs(html).includes(href), file + ': ' + href); assert.ok(fs.existsSync(target(href)), href); }
    assert.doesNotMatch(html, /jquery|bootstrap/i);
    const pageStyles = { 'products/index.html': 'products', 'servicios/index.html': 'services', 'cursos/index.html': 'courses', 'portal-academico/index.html': 'academic-portal' };
    for (const resource of ['/css/core/tokens.css', '/css/core/base.css', '/css/components/cards.css', '/css/pages/' + pageStyles[file] + '.css', '/js/load_html_created.js']) assert.ok(html.includes(resource), file + ': ' + resource);
  }
  assert.deepEqual(hrefs(read('portal-academico/index.html')).filter(href => portal.includes(href)), []);
});
test('controles, fallback y pie incluyen las nuevas rutas', () => {
  const loader = read('js/load_html_created.js');
  for (const token of ["'aria-expanded'", "'Escape'", "'pointerenter'", "'pointerleave'", "'focusout'", 'closeOthers', '(hover: hover) and (pointer: fine)']) assert.ok(loader.includes(token), token);
  for (const href of ['/cursos/', '/portal-academico/']) {
    assert.ok(loader.includes(`href="${href}"`));
    assert.ok(hrefs(read('html/footer_main.html')).includes(href));
  }
});
test('sitemap solo contiene rutas públicas existentes', () => {
  const xml = read('sitemap.xml');
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  for (const href of ['/cursos/', '/portal-academico/']) assert.ok(locations.includes('https://quynza.co' + href));
  for (const location of locations) {
    assert.ok(location.startsWith('https://quynza.co/'), location);
    assert.doesNotMatch(location, /login|contenido|admin/i);
    assert.ok(fs.existsSync(target(new URL(location).pathname)), location);
  }
});
console.log('Las comprobaciones estáticas no sustituyen interacción, foco ni diseño en navegador.');
process.exitCode = failures ? 1 : 0;
