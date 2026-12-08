// Controles estáticos GEN-02.E; no sustituyen la revisión visual ni funcional en navegador.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = url => fs.existsSync(path.join(root, url.replace(/^\//, ''), url.endsWith('/') ? 'index.html' : ''));
const pages = {
  esp32: { dir: 'entrenadoresp32', links: ['/products/curso_micropython/', '/products/curso_iot/', '/products/entrenadorlogica/', '/products/curso_ia/', '/products/tractomula/'], words: ['MicroPython', 'sensores', 'actuadores', 'IoT', 'Node-RED'], images: ['/img/entrenador_esp32-sinbg.png', '/img/curso_esp32.png', '/img/curso_iot.png'] },
  logica: { dir: 'entrenadorlogica', links: ['/products/curso_logica/', '/products/entrenadoresp32/', '/products/curso_ia/', '/products/tractomula/'], words: ['modular', 'compuertas', 'circuitos', 'solucionario'], images: ['/img/entrenador_logica-sinbg.png', '/img/manual_logica-sinbg.png'] },
  tractomula: { dir: 'tractomula', links: ['/products/entrenadoresp32/', '/products/curso_micropython/', '/products/curso_iot/'], words: ['impresión 3D', 'inalámbrico', 'control remoto', 'tráiler'], images: ['/img/proy_tractomula-sin-bg.png', '/img/tractomula-sinbg.png', '/img/control-sinbg.png', '/img/trailer-sinbg.png'] }
};
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); } }
test('rutas, contenido y enlaces existentes', () => {
  for (const p of Object.values(pages)) {
    const html = read(`products/${p.dir}/index.html`);
    for (const route of ['/products/', '/contact/', ...p.links]) { assert.ok(html.includes(`href="${route}"`), `${p.dir}: ${route}`); assert.ok(exists(route), route); }
    for (const word of p.words) assert.ok(html.toLowerCase().includes(word.toLowerCase()), `${p.dir}: ${word}`);
    for (const id of ['hero-banner', 'features', 'benefits', 'related-products', 'cta']) assert.ok(html.includes(`id="${id}"`), `${p.dir}: ${id}`);
    assert.ok(html.includes(p.dir === 'tractomula' ? 'id="video-gallery"' : 'id="courses"'));
  }
});
test('componentes, metadatos y estructura accesible', () => {
  for (const [key, p] of Object.entries(pages)) {
    const html = read(`products/${p.dir}/index.html`);
    const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', 'components/product-detail', `pages/product-${key}`].map(s => `/css/${s}.css`);
    assert.deepEqual([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]), sheets);
    for (const sheet of sheets) assert.ok(exists(sheet), sheet);
    assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
    assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
    assert.ok(exists('/js/load_html_created.js'));
    assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|fonts\.googleapis\.com|style\.(?:default|sections|navbar)/i);
    assert.match(html, /<html lang="es">/); assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.ok(html.includes(`rel="canonical" href="https://quynza.co/products/${p.dir}/"`));
    assert.match(html, /href="#contenido"/); assert.match(html, /<main id="contenido"/);
    assert.equal((html.match(/<main\b/gi) || []).length, 1); assert.equal((html.match(/<h1\b/gi) || []).length, 1);
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, p.dir);
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
    assert.doesNotMatch(html, /<form\b|target="_blank"/i);
  }
});
test('imágenes locales con dimensiones reales y límites responsive', () => {
  for (const p of Object.values(pages)) {
    const html = read(`products/${p.dir}/index.html`);
    for (const image of p.images) assert.ok(html.includes(`src="${image}"`), image);
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      const src = /src="(\/img\/[^\"]+)"/.exec(tag); const size = /width="(\d+)" height="(\d+)"/.exec(tag);
      assert.ok(src && size && exists(src[1]), tag); assert.match(tag, /\balt="[^"]*"/);
      const png = fs.readFileSync(path.join(root, src[1].slice(1)));
      assert.equal(Number(size[1]), png.readUInt32BE(16), src[1]); assert.equal(Number(size[2]), png.readUInt32BE(20), src[1]);
    }
  }
  const css = read('css/components/product-detail.css') + read('css/pages/product-logica.css') + read('css/pages/product-tractomula.css');
  assert.match(css, /object-fit:\s*contain/); assert.match(css, /minmax\(0,\s*1fr\)/); assert.match(css, /@media/);
  assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
});
test('galería y reproductor local sin reproducción automática', () => {
  const html = read('products/tractomula/index.html');
  const video = html.match(/<video\b[^>]*>[\s\S]*?<\/video>/i); assert.ok(video);
  assert.match(video[0], /\bcontrols\b/); assert.match(video[0], /preload="(?:metadata|none)"/); assert.doesNotMatch(video[0], /\bautoplay\b/i);
  assert.match(video[0], /src="\/img\/video-tractomula\.mp4" type="video\/mp4"/); assert.ok(exists('/img/video-tractomula.mp4'));
  assert.equal((html.match(/<figure\b/g) || []).length, 3);
});
console.log('Controles estáticos: no acreditan renderizado, accesibilidad ni interacción reales.');
process.exitCode = failures ? 1 : 0;
