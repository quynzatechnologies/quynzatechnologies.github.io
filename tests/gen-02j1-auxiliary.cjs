const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const frontend = path.resolve(__dirname, '../src/frontend');
const read = p => fs.readFileSync(path.join(frontend, p), 'utf8');
const exists = p => fs.existsSync(path.join(frontend, p.replace(/^\//, '')));
const html = read('404.html');
const css = read('css/pages/error-404.css');
const tags = (s, name) => [...s.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`, 'i'))?.[1];
const field = (s, name) => s.match(new RegExp(`<${name}>([^<]+)</${name}>`))?.[1];
const publicPage = url => {
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://quynza.co');
  assert.equal(parsed.search, '');
  assert.equal(parsed.hash, '');
  assert.match(parsed.pathname, /^\/(?:[a-z0-9_-]+\/)*$/);
  assert.doesNotMatch(parsed.pathname, /(?:^|\/)(?:admin|_preview|contenido|login)(?:\/|$)|404/i);
  assert.ok(exists(parsed.pathname + 'index.html'), url);
  return parsed.pathname;
};

test('404 semántico, metadatos, componentes y recursos', () => {
  assert.match(html, /<html lang="es">/i);
  assert.match(html, /<meta charset="utf-8">/i);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /<title>[^<]*Página no encontrada[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  const robots = tags(html, 'meta').find(tag => attr(tag, 'name') === 'robots');
  assert.ok(robots && /(?:^|[,\s])noindex(?:$|[,\s])/i.test(attr(robots, 'content')));
  assert.equal(tags(html, 'main').length, 1);
  assert.equal(tags(html, 'h1').length, 1);
  assert.match(html, /Error 404/);
  for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container']) assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  const styles = tags(html, 'link').filter(tag => attr(tag, 'rel') === 'stylesheet').map(tag => attr(tag, 'href'));
  assert.deepEqual(styles, ['/css/core/tokens.css', '/css/core/base.css', '/css/components/buttons.css', '/css/components/header.css', '/css/components/navigation.css', '/css/components/footer.css', '/css/pages/error-404.css']);
  assert.deepEqual(tags(html, 'script').map(tag => attr(tag, 'src')), ['/js/load_html_created.js']);
  assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)|localhost|http-equiv\s*=\s*["']refresh/i);
  assert.match(read('css/core/base.css'), /:focus-visible\s*\{/);
  assert.match(css, /@media\s*\(max-width:/);
});

test('404 conserva acciones y recursos desde una ruta anidada sin fragmentos ni JavaScript', () => {
  const nested = 'https://quynza.co/ruta/inexistente/profunda';
  const links = tags(html, 'a').map(tag => attr(tag, 'href'));
  assert.deepEqual(links, ['/', '/contact/']);
  for (const url of [...links, ...tags(html, 'link').map(tag => attr(tag, 'href')), ...tags(html, 'script').map(tag => attr(tag, 'src'))]) {
    assert.ok(url.startsWith('/') && !url.startsWith('//'), url);
    assert.equal(new URL(url, nested).pathname, url);
    assert.ok(exists(url.endsWith('/') ? url + 'index.html' : url), url);
  }
  assert.match(html, /<main\b[\s\S]*href="\/"[\s\S]*href="\/contact\/"[\s\S]*<\/main>/);
  const loader = read('js/load_html_created.js');
  for (const name of ['header_comm', 'nav_header_main', 'footer_main', 'footer_copyright']) {
    assert.ok(loader.includes(`/html/${name}.html`));
    assert.ok(exists(`/html/${name}.html`));
  }
});

test('RSS conserva entradas públicas legítimas con contenido respaldado', () => {
  const xml = read('index.xml');
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(xml, /<atom:link href="https:\/\/quynza\.co\/index\.xml" rel="self" type="application\/rss\+xml"\s*\/>/);
  assert.doesNotMatch(xml, /localhost|lorem ipsum|<pubDate>|<lastBuildDate>|<generator>Hugo/i);
  const expected = ['/quehacemos/', '/quienessomos/', '/servicios/consultoria_ia/', '/servicios/consultoria_robotica/', '/contact/', '/products/curso_ia/', '/products/entrenadorlogica/', '/products/tractomula/'];
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
  assert.equal(items.length, expected.length);
  const urls = items.map(item => {
    const link = field(item, 'link');
    assert.ok(field(item, 'title'));
    assert.equal(field(item, 'guid'), link);
    const p = publicPage(link);
    const description = field(item, 'description');
    assert.ok(description);
    assert.equal(description, attr(tags(read(p + 'index.html'), 'meta').find(tag => attr(tag, 'name') === 'description'), 'content'));
    return p;
  });
  assert.deepEqual(urls, expected);
});

test('previsualización retirada y sitemap coherente', () => {
  assert.equal(exists('_preview'), false);
  assert.equal(exists('css/pages/design-preview.css'), false);
  const xml = read('sitemap.xml');
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(locations.length, 20);
  assert.equal(new Set(locations).size, 20);
  for (const url of locations) publicPage(url);
  for (const match of read('index.xml').matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g)) assert.ok(locations.includes(match[1]), match[1]);
});
