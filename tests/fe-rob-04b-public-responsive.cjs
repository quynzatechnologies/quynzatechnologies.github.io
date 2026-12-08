const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8');
const sections = read('css/style.sections.css');
const navbar = read('css/style.navbar.css');
const base = read('css/style.default.clean.css');
let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`OK ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}

test('banners, mapa y multimedia tienen límites locales', () => {
  for (const token of ['.col-md-7[style*="padding-left"]', 'padding-left: 15px !important',
    'iframe[src^="https://www.google.com/maps/embed"]', 'min-width: 0 !important',
    '#video-gallery video', '#courses video', 'height: auto', 'background-size: cover !important']) {
    assert.ok(sections.includes(token), token);
  }
  assert.match(base, /\.image-container img\s*\{[^}]*max-width:\s*50%\s*;[^}]*height:\s*auto\s*;/s);
});
test('navegación móvil conserva control, marca y enlaces', () => {
  const nav = read('html/nav_header_main.html');
  const component = read('css/components/navigation.css');
  const loader = read('js/load_html_created.js');
  for (const token of ['<details', '<summary', 'aria-controls="q-nav-links"', 'aria-controls="q-nav-products"', 'aria-controls="q-nav-services"', 'aria-controls="q-nav-courses"', 'aria-controls="q-nav-about"', '/img/logo-hor.png', '/contact/', '/products/', '/servicios/', '/cursos/', '/portal-academico/']) assert.ok(nav.includes(token), token);
  for (const token of [':focus-visible', '@media (min-width: 1200px)', '.q-nav__brand img']) assert.ok(component.includes(token), token);
  for (const token of ["'aria-expanded'", "'Escape'", "'aria-current'"]) assert.ok(loader.includes(token), token);
  assert.doesNotMatch(nav, /data-toggle=|data-target=/);
});

test('destinos y nombres accesibles de los fragmentos compartidos', () => {
  for (const file of ['header_comm', 'nav_header_main', 'footer_main']) {
    const previous = execFileSync('git', ['show', 'aab0890:src/frontend/html/' + file + '.html'], { cwd: root, encoding: 'utf8' });
    const current = read('html/' + file + '.html');
    const hrefs = html => [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/\/$/, ''));
    for (const href of hrefs(previous).filter(href => href !== '#')) assert.ok(hrefs(current).includes(href), file + ': ' + href);
  }
  const comm = read('html/header_comm.html');
  for (const anchor of comm.match(/<a\b[^>]*>/g)) assert.match(anchor, /aria-label="[^"]+"|href="(?:mailto:|tel:)/);
  for (const anchor of comm.match(/<a\b[^>]*target="_blank"[^>]*>/g)) assert.match(anchor, /rel="noopener noreferrer"/);
  assert.match(read('html/footer_copyright.html'), /2026, Quynza Technologies/);
});
test('contacto conserva controles y mapa', () => {
  const html = read('contact/index.html');
  for (const token of ['id="contact-form"', 'id="hp"', 'id="privacy"', 'id="contact-submit-btn"', 'id="contact-response"', 'https://www.google.com/maps/embed']) assert.ok(html.includes(token), token);
});
test('recursos y rutas representativos se conservan', () => {
  for (const [file, tokens] of Object.entries({
    'index.html': ['/img/banner_vacio.png', '/quehacemos/', '/contact/'],
    'products/tractomula/index.html': ['/img/video-tractomula.mp4', 'controls'],
    'products/curso_iot/login.html': ['id="login-form-iot"', 'id="register-form"'],
    'html/footer_main.html': ['/contact', 'Contacto']
  })) for (const token of tokens) {
    const html = file === 'index.html' ? execFileSync('git', ['show', '0531971:src/frontend/index.html'], { cwd: root, encoding: 'utf8' }) : read(file);
    assert.ok(html.includes(token), `${file}: ${token}`);
  }
});
test('sin ocultación horizontal global', () => {
  for (const sheet of [base, sections, navbar]) {
    const clean = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of clean.matchAll(/(?:^|})\s*(html|body|html\s*,\s*body|body\s*,\s*html)\s*\{([^{}]*)\}/gm)) {
      assert.doesNotMatch(match[2], /overflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i);
    }
  }
});
console.log('Comprobaciones estáticas: no acreditan renderizado ni interacción real.');
process.exitCode = failures ? 1 : 0;
