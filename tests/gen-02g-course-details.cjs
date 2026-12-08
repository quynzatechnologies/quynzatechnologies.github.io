// Controles estáticos GEN-02.G; no sustituyen la revisión visual ni funcional.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const repo = path.resolve(__dirname, '..');
const root = path.join(repo, 'src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = url => fs.existsSync(path.join(root, url.replace(/^\//, ''), url.endsWith('/') ? 'index.html' : ''));
const pages = {
  logica: { image: 'entrenador_logica-sinbg.png', features: 6, benefits: 4, related: ['/products/entrenadorlogica/', '/products/curso_micropython/', '/products/curso_ia/'] },
  micropython: { image: 'curso_esp32.png', features: 5, benefits: 3, related: ['/products/entrenadoresp32/', '/products/curso_iot/', '/products/curso_ia/'] },
  iot: { image: 'curso_iot.png', features: 5, benefits: 3, related: ['/products/entrenadoresp32/', '/products/curso_micropython/', '/products/curso_ia/'] },
  ia: { image: 'curso_ia.png', features: 6, benefits: 2, related: ['/products/entrenadoresp32/', '/products/curso_micropython/', '/products/curso_iot/'] }
};
const section = (html, id, next) => html.slice(html.indexOf(`id="${id}"`), next ? html.indexOf(`id="${next}"`) : undefined);
const text = html => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const entries = (html, heading) => [...html.matchAll(new RegExp(`<${heading}>([\\s\\S]*?)<\\/${heading}>\\s*<p>([\\s\\S]*?)<\\/p>`, 'g'))].map(m => [text(m[1]), text(m[2])]);
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); } }
test('contenidos, beneficios, relaciones, anclas y acceso existentes', () => {
  for (const [key, data] of Object.entries(pages)) {
    const file = `products/curso_${key}/index.html`, html = read(file);
    const original = execFileSync('git', ['show', `dc19855:src/frontend/${file}`], { cwd: repo, encoding: 'utf8' }).replace(/<!--[\s\S]*?-->/g, '');
    for (const id of ['hero-banner', 'features', 'benefits', 'related-products', 'cta']) assert.equal(html.split(`id="${id}"`).length - 1, 1, `${key}: ${id}`);
    for (const [id, next, count] of [['features', 'benefits', data.features], ['benefits', 'related-products', data.benefits]]) {
      const oldEntries = entries(section(original, id, next), 'h4');
      const newEntries = entries(section(html, id, next), 'h3');
      assert.equal(oldEntries.length, count, key + ': original ' + id);
      assert.deepEqual(newEntries, oldEntries, key + ': ' + id);
    }
    const oldHero = section(original, 'hero-banner', 'features'), newHero = section(html, 'hero-banner', 'features');
    assert.equal(text(oldHero.match(/<h1>([\s\S]*?)<\/h1>/)[1]), text(newHero.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]));
    for (const p of oldHero.matchAll(/<p>([\s\S]*?)<\/p>/g)) assert.ok(newHero.includes(p[1].trim()), key + ': descripción');
    const oldRelated = entries(section(original, 'related-products', 'cta').replace(/<\/a>\s*<p>/g, '<p>'), 'h4');
    const newRelated = entries(section(html, 'related-products', 'cta'), 'h3');
    assert.deepEqual(newRelated, oldRelated, key + ': descripciones relacionadas');
    for (const route of ['/cursos/', '/contact/', ...data.related]) { assert.ok(html.includes(`href="${route}"`), key + ': ' + route); assert.ok(exists(route), route); }
    const login = `/products/curso_${key}/login.html`;
    if (key === 'ia') {
      for (const match of html.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+))/gi)) {
        const href = match[1] ?? match[2] ?? match[3];
        const pathname = decodeURIComponent(new URL(href, `https://quynza.co/products/curso_${key}/`).pathname);
        assert.doesNotMatch(pathname, /(?:^|\/)(?:login\.html|contenido)(?:\/|$)/i, `${key}: acceso académico ${href}`);
      }
    }
    else { assert.ok(exists(login)); assert.ok(html.includes('href="/portal-academico/">Acceso para estudiantes</a>')); }
    const oldCta = section(original, 'cta'), newCta = section(html, 'cta');
    for (const tag of ['h2', 'p']) { const value = text(oldCta.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`))[1]); assert.ok(text(newCta).includes(value), key + ': CTA ' + tag); }
  }
  const logic = read('products/curso_logica/index.html');
  assert.match(section(logic, 'related-products', 'cta'), /href="\/products\/entrenadorlogica\/" aria-label="Entrenador de Lógica Digital"><img src="\/img\/entrenador_logica-sinbg\.png"/);
});
test('metadatos, componentes, semántica y dependencias', () => {
  const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', 'components/course-detail'].map(s => `/css/${s}.css`);
  for (const [key, data] of Object.entries(pages)) {
    const html = read(`products/curso_${key}/index.html`), canonical = `https://quynza.co/products/curso_${key}/`, image = `https://quynza.co/img/${data.image}`;
    assert.deepEqual([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]), sheets);
    for (const sheet of sheets) assert.ok(exists(sheet), sheet);
    assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
    assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
    assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|sidebar_nav|style\.(?:default|sections|navbar)|localhost|sharing-default\.png|\bTags\b/i);
    assert.match(html, /<html lang="es">/); assert.match(html, /<meta charset="utf-8">/i);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`)); assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    for (const name of ['og:title', 'og:description', 'twitter:title', 'twitter:description']) assert.match(html, new RegExp(`(?:name|property)="${name}" content="[^"]+"`));
    assert.ok(html.includes(`property="og:image" content="${image}"`)); assert.ok(html.includes(`name="twitter:image" content="${image}"`));
    const png = fs.readFileSync(path.join(root, 'img', data.image));
    assert.ok(html.includes(`property="og:image:width" content="${png.readUInt32BE(16)}"`)); assert.ok(html.includes(`property="og:image:height" content="${png.readUInt32BE(20)}"`));
    assert.match(html, /href="#contenido"/); assert.match(html, /<main id="contenido"/);
    assert.equal((html.match(/<main\b/gi) || []).length, 1); assert.equal((html.match(/<h1\b/gi) || []).length, 1);
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, key);
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
    assert.doesNotMatch(html, /<form\b|target="_blank"/i);
    for (const match of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) assert.ok(exists(match[1]), `${key}: ${match[1]}`);
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      const src = /src="(\/img\/[^"]+)"/.exec(tag), size = /width="(\d+)" height="(\d+)"/.exec(tag);
      assert.ok(src && size && exists(src[1]), tag); assert.match(tag, /\balt="[^"]*"/);
      const bytes = fs.readFileSync(path.join(root, src[1].slice(1)));
      assert.equal(Number(size[1]), bytes.readUInt32BE(16), src[1]); assert.equal(Number(size[2]), bytes.readUInt32BE(20), src[1]);
    }
  }
});
test('estilos compartidos y límites adaptables', () => {
  const css = read('css/components/course-detail.css');
  for (const token of ['.course-hero__layout', '.course-topics', '.course-benefits__grid', '.course-related', 'object-fit: contain', 'minmax(0, 1fr)', '@media', ':focus-visible']) assert.ok(css.includes(token), token);
  assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
});
console.log('Controles estáticos: no acreditan renderizado, accesibilidad ni interacción reales.');
process.exitCode = failures ? 1 : 0;
