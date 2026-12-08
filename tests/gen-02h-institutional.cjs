// Controles estáticos GEN-02.H; no sustituyen la revisión en navegador.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const repo = path.resolve(__dirname, '..');
const root = path.join(repo, 'src/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const pages = {
  quehacemos: { css: 'what-we-do', anchors: ['hero-banner', 'specialties', 'how-we-work', 'benefits', 'cta'], groups: [['specialties', 'how-we-work', 6], ['how-we-work', 'benefits', 5], ['benefits', 'cta', 3]], routes: ['/servicios/consultoria_robotica/', '/servicios/consultoria_ia/', '/cursos/', '/servicios/impresion_3d/', '/servicios/escaner_3d/', '/servicios/sistemas_embebidos/'] },
  quienessomos: { css: 'about', anchors: ['hero-banner', 'benefits', 'specialties', 'cta'], groups: [['benefits', 'specialties', 3], ['specialties', 'cta', 3]], routes: [] }
};
const section = (html, id, next) => html.slice(html.indexOf(`id="${id}"`), next ? html.indexOf(`id="${next}"`) : undefined);
const clean = value => value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const paragraphs = html => [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => clean(m[1]));
const entries = (html, level) => [...html.matchAll(new RegExp(`<h${level}>([\\s\\S]*?)<\\/h${level}>\\s*<p>([\\s\\S]*?)<\\/p>`, 'g'))].map(m => [clean(m[1]), clean(m[2])]);
const exists = url => {
  const pathname = decodeURIComponent(new URL(url, 'https://quynza.co/').pathname);
  return fs.existsSync(path.join(root, pathname.replace(/^\//, ''), pathname.endsWith('/') ? 'index.html' : ''));
};
let failures = 0;
function test(name, fn) { try { fn(); console.log('OK ' + name); } catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); } }

test('contenido original, secciones y enlaces de especialidades', () => {
  for (const [slug, data] of Object.entries(pages)) {
    const file = `${slug}/index.html`, html = read(file);
    const old = execFileSync('git', ['show', `73a3f7c:src/frontend/${file}`], { cwd: repo, encoding: 'utf8' }).replace(/<!--[\s\S]*?-->/g, '');
    for (const id of data.anchors) assert.equal(html.split(`id="${id}"`).length - 1, 1, `${slug}: ${id}`);
    for (const text of paragraphs(section(old, 'hero-banner', data.anchors[1]))) assert.ok(clean(html).includes(text), `${slug}: ${text}`);
    for (const [id, next, count] of data.groups) {
      const previous = entries(section(old, id, next), 4);
      const current = entries(section(html, id, next), 3);
      assert.equal(previous.length, count, `${slug}: ${id}`);
      assert.equal(current.length, count, `${slug}: ${id}`);
      for (let i = 0; i < count; i++) {
        const expected = previous[i][0].replace(/^\d+\.\s*/, '').replace('Escáner 3D', 'Escaneo 3D');
        assert.equal(current[i][0], expected, `${slug}: ${id}`);
        assert.equal(current[i][1], previous[i][1], `${slug}: ${expected}`);
      }
    }
    for (const text of paragraphs(section(old, 'cta'))) assert.ok(clean(section(html, 'cta')).includes(text), `${slug}: contacto`);
    for (const url of ['/contact/', ...data.routes]) { assert.ok(html.includes(`href="${url}"`), url); assert.ok(exists(url), url); }
  }
  assert.match(section(read('quehacemos/index.html'), 'how-we-work', 'benefits'), /<ol class="what-process">[\s\S]*<\/ol>/);
});

test('metadatos, semántica, componentes y recursos', () => {
  const logo = fs.readFileSync(path.join(root, 'img/logo-hor.png'));
  assert.equal(logo.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  for (const [slug, data] of Object.entries(pages)) {
    const html = read(`${slug}/index.html`), canonical = `https://quynza.co/${slug}/`;
    const sheets = ['core/tokens', 'core/base', 'components/buttons', 'components/cards', 'components/header', 'components/navigation', 'components/footer', `pages/${data.css}`].map(s => `/css/${s}.css`);
    assert.deepEqual([...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(m => m[1]), sheets);
    assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m => m[1]), ['/js/load_html_created.js']);
    assert.match(html, /<script src="\/js\/load_html_created\.js" defer><\/script>/);
    assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)|localhost|sharing-default\.png|\bTags\b/i);
    assert.match(html, /<html lang="es">/); assert.match(html, /<meta charset="utf-8">/i);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<title>[^<]+\| Quynza Technologies<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
    assert.ok(html.includes(`property="og:url" content="${canonical}"`));
    for (const name of ['og:title', 'og:description', 'twitter:title', 'twitter:description']) assert.match(html, new RegExp(`(?:name|property)="${name}" content="[^"]+"`));
    for (const name of ['property="og:image"', 'name="twitter:image"']) assert.ok(html.includes(`${name} content="https://quynza.co/img/logo-hor.png"`));
    assert.match(html, /href="#contenido"/); assert.match(html, /<main id="contenido"/);
    assert.equal((html.match(/<main\b/gi) || []).length, 1); assert.equal((html.match(/<h1\b/gi) || []).length, 1);
    const levels = [...html.matchAll(/<h([1-6])\b/gi)].map(m => Number(m[1]));
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, slug);
    for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
    for (const match of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) assert.ok(exists(match[1]), `${slug}: ${match[1]}`);
    for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${match[1]}"`), `${slug}: ${match[1]}`);
  }
  const loader = read('js/load_html_created.js');
  for (const fragment of ['header_comm', 'nav_header_main', 'footer_main', 'footer_copyright']) assert.ok(loader.includes(`/html/${fragment}.html`));
});

test('estilos adaptables y foco', () => {
  const what = read('css/pages/what-we-do.css'), about = read('css/pages/about.css');
  for (const css of [what, about]) {
    for (const token of ['.institutional-skip:focus', 'minmax(0, 1fr)', '@media', ':focus-visible']) assert.ok(css.includes(token), token);
    assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
  }
  for (const token of ['.what-process', 'repeat(5, minmax(0, 1fr))', 'border-left: 2px solid']) assert.ok(what.includes(token), token);
});
console.log('Controles estáticos: no acreditan diseño, accesibilidad ni interacción en navegador.');
process.exitCode = failures ? 1 : 0;
