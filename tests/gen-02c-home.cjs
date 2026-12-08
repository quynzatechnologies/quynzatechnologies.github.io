const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../src/frontend');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('index.html');
const css = read('css/pages/home.css');
let failures = 0;
function test(name, fn) {
  try { fn(); console.log('OK ' + name); }
  catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); }
}

test('fundamentos, componentes y cargador explícitos', () => {
  const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', 'pages/home'];
  const actual = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]);
  assert.deepEqual(actual, sheets.map(p => '/css/' + p + '.css'));
  assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
  assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
  for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) {
    assert.equal([...html.matchAll(new RegExp('id="' + id + '"', 'g'))].length, 1, id);
  }
  assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)/i);
});
test('semántica, metadatos y acceso', () => {
  assert.match(html, /<html lang="es">/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.equal((html.match(/<main\b/gi) || []).length, 1);
  assert.match(html, /href="#contenido"/);
  assert.match(html, /<main id="contenido"/);
  assert.match(html, /rel="canonical" href="https:\/\/quynza\.co\/"/);
  assert.doesNotMatch(html, /localhost|hugo|content="Tags"|<form\b|type="password"/i);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus/);
  const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, 'salto de nivel');
});
test('catálogos y destinos individuales existentes', () => {
  const routes = ['/products/', '/servicios/', '/cursos/', '/portal-academico/', '/contact/',
    '/products/entrenadoresp32/', '/products/entrenadorlogica/', '/products/tractomula/',
    '/servicios/consultoria_ia/', '/servicios/consultoria_robotica/', '/servicios/sistemas_embebidos/', '/servicios/impresion_3d/', '/servicios/escaner_3d/',
    '/products/curso_logica/', '/products/curso_micropython/', '/products/curso_iot/', '/products/curso_ia/'];
  for (const href of routes) {
    assert.ok(html.includes('href="' + href + '"'), href);
    assert.ok(fs.existsSync(path.join(root, href.slice(1), 'index.html')), href);
  }
  for (const stage of ['Análisis', 'Diseño', 'Desarrollo', 'Entrega']) assert.ok(html.includes('<h3>' + stage + '</h3>'));
});
test('imágenes locales, dimensiones y carga diferida', () => {
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  assert.equal(images.length, 6);
  for (const [i, tag] of images.entries()) {
    const src = /src="(\/img\/[^"]+)"/.exec(tag);
    assert.ok(src && fs.existsSync(path.join(root, src[1].slice(1))), tag);
    assert.match(tag, /alt="[^"]+"/);
    assert.match(tag, /width="\d+" height="\d+"/);
    if (i >= 3) assert.match(tag, /loading="lazy"/);
  }
});
console.log('Comprobaciones estáticas; no sustituyen la revisión en navegador.');
process.exitCode = failures ? 1 : 0;
