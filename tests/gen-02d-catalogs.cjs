// Controles estáticos de GEN-02.D; complementar con regresión y navegador real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const hrefs = html => [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
const pages = {
  products: { file: 'products/index.html', routes: ['/products/entrenadoresp32/', '/products/entrenadorlogica/', '/products/tractomula/'] },
  services: { file: 'servicios/index.html', routes: ['/servicios/consultoria_ia/', '/servicios/consultoria_robotica/', '/servicios/sistemas_embebidos/', '/servicios/impresion_3d/', '/servicios/escaner_3d/'] },
  courses: { file: 'cursos/index.html', routes: ['/products/curso_logica/', '/products/curso_micropython/', '/products/curso_iot/', '/products/curso_ia/'] }
};
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); } }
test('rutas propias y destinos existentes', () => {
  for (const [name, page] of Object.entries(pages)) {
    const links = hrefs(read(page.file));
    for (const route of page.routes) {
      assert.equal(links.filter(link => link === route).length, 1, name + ': ' + route);
      assert.ok(fs.existsSync(path.join(root, route.slice(1), 'index.html')), route);
    }
    for (const [other, entry] of Object.entries(pages)) if (name !== other) {
      for (const route of entry.routes) assert.ok(!links.includes(route), name + ': ' + route);
    }
  }
  for (const name of ['products', 'services']) assert.ok(hrefs(read(pages[name].file)).includes('/contact/'));
  const courses = hrefs(read(pages.courses.file));
  assert.ok(courses.includes('/portal-academico/'));
  assert.ok(!courses.some(href => /login|registro|inscripci[oó]n/i.test(href)));
});
test('componentes, hojas, metadatos y estructura', () => {
  for (const [name, page] of Object.entries(pages)) {
    const html = read(page.file);
    const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', 'pages/' + name].map(p => '/css/' + p + '.css');
    assert.deepEqual([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]), sheets);
    for (const sheet of sheets) assert.ok(fs.existsSync(path.join(root, sheet.slice(1))), sheet);
    assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
    assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
    assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)|\/css\/pages\/(?:home|catalog)\.css/i);
    assert.match(html, /<html lang="es">/);
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.ok(html.includes('rel="canonical" href="https://quynza.co/' + page.file.replace('index.html', '') + '"'));
    assert.match(html, /href="\/img\/favicon\.ico"/);
    assert.equal((html.match(/<main\b/gi) || []).length, 1);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1);
    assert.match(html, /href="#contenido"/);
    assert.match(html, /<main id="contenido"/);
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, page.file);
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
    const css = read('css/pages/' + name + '.css');
    assert.match(css, /:focus/);
    assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
  }
});
test('fotografías y recursos gráficos locales', () => {
  const products = read(pages.products.file);
  for (const image of ['entrenador_esp32-sinbg.png', 'entrenador_logica-sinbg.png', 'proy_tractomula-sin-bg.png']) assert.ok(products.includes('/img/' + image), image);
  const css = read('css/pages/products.css');
  assert.match(css, /object-fit:\s*contain/);
  assert.match(css, /\.products-card \.card__media img\s*\{[^}]*height:\s*100%/s);
  for (const page of Object.values(pages)) for (const tag of read(page.file).match(/<img\b[^>]*>/gi) || []) {
    const src = /src="(\/img\/[^"]+)"/.exec(tag);
    assert.ok(src && fs.existsSync(path.join(root, src[1].slice(1))), tag);
    assert.match(tag, /\balt="[^"]*"/);
    assert.match(tag, /\bwidth="\d+" height="\d+"/);
  }
});
test('agrupación de servicios y separación del portal', () => {
  const html = read(pages.services.file);
  const group = id => { const match = html.match(new RegExp('<section class="services-group" aria-labelledby="' + id + '">([\\s\\S]*?)</section>')); assert.ok(match, id); return hrefs(match[1]); };
  assert.deepEqual(group('consultoria-title'), pages.services.routes.slice(0, 2));
  assert.deepEqual(group('desarrollo-title'), pages.services.routes.slice(2));
  const courses = read(pages.courses.file);
  assert.equal((courses.match(/<article\b/g) || []).length, 4);
  assert.doesNotMatch(courses, /<form\b|type="password"/i);
  const portal = read('portal-academico/index.html');
  assert.ok(portal.includes('/css/pages/academic-portal.css'));
  assert.doesNotMatch(portal, /\/css\/pages\/(?:products|services|courses)\.css/);
  assert.ok(fs.existsSync(path.join(root, 'css/pages/academic-portal.css')));
});
console.log('Controles estáticos: no acreditan renderizado, accesibilidad ni interacción reales.');
process.exitCode = failures ? 1 : 0;
