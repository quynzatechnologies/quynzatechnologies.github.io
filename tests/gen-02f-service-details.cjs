// Controles estáticos GEN-02.F; no sustituyen la revisión en navegador.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = url => fs.existsSync(path.join(root, url.replace(/^\//, ''), url.endsWith('/') ? 'index.html' : ''));
const pages = {
  consultoria_ia: { links: ['consultoria_robotica'], words: ['Estrategias de Implementación', 'Análisis de Impacto', 'Soluciones Personalizadas', 'Integración de Tecnologías', 'transferencia de conocimiento', 'Innovación Sostenible', 'Optimización de Procesos', 'Ventaja Competitiva'] },
  consultoria_robotica: { links: ['consultoria_ia'], words: ['Evaluación de Necesidades', 'Diseño e Implementación de Sistemas Robóticos', 'Automatización de Procesos', 'Integración de Tecnologías Emergentes', 'Mejoras en la Eficiencia', 'Innovación Sostenible', 'Reducción de Costos y Mejora de Calidad'] },
  sistemas_embebidos: { links: ['consultoria_robotica', 'consultoria_ia'], words: ['Diseño de Hardware', 'Desarrollo de Firmware', 'Integración de Sensores y Actuadores', 'Prototipado y Validación', 'Soluciones a Medida', 'Integración Eficiente', 'Escalabilidad y Mantenibilidad'] },
  impresion_3d: { links: ['sistemas_embebidos', 'consultoria_robotica'], words: ['Prototipado Funcional', 'Piezas a Medida', 'Validación de Diseño', 'Soporte al Desarrollo', 'Reducción de Tiempos', 'Iteración Rápida', 'Soporte a la Ingeniería'] },
  escaner_3d: { links: ['impresion_3d', 'sistemas_embebidos'], words: ['Digitalización de Piezas', 'Ingeniería Inversa', 'Preparación de Modelos 3D', 'Soporte al Desarrollo', 'Precisión Geométrica', 'Ahorro de Tiempo', 'Integración con Ingeniería'] }
};
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); } }
test('rutas, anclas, capacidades y beneficios', () => {
  for (const [dir, data] of Object.entries(pages)) {
    const html = read(`servicios/${dir}/index.html`);
    for (const route of ['/servicios/', '/contact/', ...data.links.map(link => `/servicios/${link}/`)]) {
      assert.ok(html.includes(`href="${route}"`), `${dir}: ${route}`); assert.ok(exists(route), route);
    }
    for (const word of data.words) assert.ok(html.toLowerCase().includes(word.toLowerCase()), `${dir}: ${word}`);
    for (const id of ['hero-banner', 'detalle-servicio', 'benefits', 'related-products', 'cta']) assert.equal(html.split(`id="${id}"`).length - 1, 1, `${dir}: ${id}`);
  }
});
test('componentes, metadatos y estructura', () => {
  const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', 'components/service-detail'].map(s => `/css/${s}.css`);
  for (const dir of Object.keys(pages)) {
    const html = read(`servicios/${dir}/index.html`);
    assert.deepEqual([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]), sheets);
    for (const sheet of sheets) assert.ok(exists(sheet), sheet);
    assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
    assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
    assert.ok(exists('/js/load_html_created.js'));
    assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)/i);
    assert.match(html, /<html lang="es">/); assert.match(html, /<meta charset="utf-8">/i);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    const canonical = `https://quynza.co/servicios/${dir}/`;
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
    assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    for (const meta of ['og:title', 'og:description', 'og:image', 'twitter:title', 'twitter:description', 'twitter:image']) assert.ok(html.includes(`"${meta}"`), meta);
    const image = `/img/${dir}.png`;
    for (const meta of ['property="og:image"', 'name="twitter:image"']) assert.ok(html.includes(`${meta} content="https://quynza.co${image}"`), `${dir}: ${meta}`);
    for (const resource of ['/img/favicon.ico', image, '/index.xml']) assert.ok(exists(resource), resource);
    assert.match(html, /href="#contenido"/); assert.match(html, /<main id="contenido"/);
    assert.equal((html.match(/<main\b/gi) || []).length, 1); assert.equal((html.match(/<h1\b/gi) || []).length, 1);
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, dir);
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
    assert.doesNotMatch(html, /<form\b|target="_blank"/i);
  }
});
test('gráficos locales y estilos adaptables', () => {
  const catalog = read('servicios/index.html');
  for (const dir of Object.keys(pages)) {
    const html = read(`servicios/${dir}/index.html`);
    const card = [...catalog.matchAll(/<article class="card services-card">[\s\S]*?<\/article>/g)].find(m => m[0].includes(`/servicios/${dir}/`));
    const icon = card[0].match(/<svg[\s\S]*?<\/svg>/)[0].replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
    assert.ok(html.includes(icon), dir + ': símbolo del catálogo');
    assert.match(html, /class="service-visual" aria-hidden="true"/);
    for (const match of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) assert.ok(exists(match[1]), `${dir}: ${match[1]}`);
  }
  const css = read('css/components/service-detail.css');
  for (const token of ['.service-hero__layout', '.service-features', '.service-benefits__grid', '.service-related__layout', '.service-contact', 'minmax(0, 1fr)', '@media', ':focus-visible']) assert.ok(css.includes(token), token);
  assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
});
console.log('Controles estáticos: no acreditan renderizado, accesibilidad ni interacción reales.');
process.exitCode = failures ? 1 : 0;
