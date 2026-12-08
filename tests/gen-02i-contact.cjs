const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const frontend = path.join(root, 'src', 'frontend');
const read = p => fs.readFileSync(path.join(frontend, p), 'utf8');
const html = read('contact/index.html');
const css = read('css/pages/contact.css');
const previous = execFileSync('git', ['show', 'dbe3473:src/frontend/contact/index.html'], { cwd: root, encoding: 'utf8' });
const tags = (s, name) => [...s.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => m[0]);
const attr = (tag, name) => {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+)))?(?=\\s|/?>)`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null;
};
const byId = (s, id) => {
  const matches = [...s.matchAll(/<[a-z][\w-]*\b[^>]*>/gi)].map(m => m[0]).filter(tag => attr(tag, 'id') === id);
  assert.equal(matches.length, 1, id);
  return matches[0];
};
const attrs = (tag, names) => Object.fromEntries(names.map(name => [name, attr(tag, name)]));

test('contrato del formulario, etiquetas e identificadores', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['contact-form', 'hp', 'name', 'email', 'phone', 'company', 'subject', 'message', 'privacy', 'contact-submit-btn', 'contact-response']) byId(html, id);
  const form = html.match(/<form\b[^>]*id="contact-form"[^>]*>[\s\S]*?<\/form>/i)?.[0];
  assert.ok(form);
  for (const id of ['hp', 'name', 'email', 'phone', 'company', 'subject', 'message', 'privacy']) {
    assert.equal(byId(html, id).match(/^<\w+/)[0], byId(previous, id).match(/^<\w+/)[0], id);
    byId(form, id);
    assert.deepEqual(attrs(byId(html, id), ['name', 'type', 'required', 'minlength', 'maxlength', 'rows']), attrs(byId(previous, id), ['name', 'type', 'required', 'minlength', 'maxlength', 'rows']), id);
    if (id !== 'hp') {
      assert.equal(tags(form, 'label').filter(tag => attr(tag, 'for') === id).length, 1, id);
      assert.match(form, new RegExp(`<label\\b[^>]*for="${id}"[^>]*>\\s*[^<\\s][^<]*<\\/label>`, 'i'), id);
    }
  }
  byId(form, 'contact-submit-btn');
  assert.deepEqual(attrs(byId(html, 'contact-form'), ['method', 'novalidate']), {method: 'post', novalidate: ''});
  assert.deepEqual(attrs(byId(html, 'hp'), ['style', 'tabindex', 'autocomplete', 'aria-hidden']), {style: 'display:none !important;', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true'});
  assert.equal(attr(byId(html, 'privacy'), 'required'), '');
  assert.deepEqual(attrs(byId(html, 'contact-submit-btn'), ['type', 'disabled']), {type: 'submit', disabled: ''});
  assert.deepEqual(attrs(byId(html, 'contact-response'), ['role', 'aria-live', 'aria-atomic']), {role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true'});
  assert.match(html, /<div\b[^>]*id="contact-response"[^>]*>El formulario no está disponible\. Puedes comunicarte por correo o teléfono\.<\/div>/);
  const options = s => [...s.matchAll(/<option\b[^>]*>/gi)].map(m => attr(m[0], 'value'));
  const select = form.match(/<select\b[^>]*id="subject"[^>]*>[\s\S]*?<\/select>/i)?.[0];
  assert.ok(select);
  assert.deepEqual(options(select), options(previous));
  assert.deepEqual(options(select), ['', 'soporte', 'cotizacion', 'capacitacion', 'cursos', 'otro']);
});

test('scripts, componentes, semántica y recursos', () => {
  assert.deepEqual(tags(html, 'script').map(tag => [attr(tag, 'src'), attr(tag, 'defer')]), [
    ['/js/load_html_created.js', ''], ['/js/api_client.js', ''], ['/js/contact.js', '']
  ]);
  for (const id of ['header-comm-container', 'header-nav-main-container', 'footer-main-container', 'footer-copyright-container', 'hero-banner', 'cta', 'contenido']) byId(html, id);
  for (const name of ['header_comm', 'nav_header_main', 'footer_main', 'footer_copyright']) assert.ok(read('js/load_html_created.js').includes(`/html/${name}.html`));
  assert.equal(tags(html, 'main').length, 1); assert.equal(tags(html, 'h1').length, 1);
  assert.match(html, /href="#contenido"/);
  assert.doesNotMatch(html, /bootstrap|jquery|fontawesome|style\.(?:default|sections|navbar)|localhost|sharing-default\.png|\bTags\b/i);
  for (const tag of [...tags(html, 'link'), ...tags(html, 'script')]) {
    const url = attr(tag, 'href') ?? attr(tag, 'src');
    if (url && url.startsWith('/')) assert.ok(fs.existsSync(path.join(frontend, url.slice(1))), url);
  }
  for (const tag of tags(html, 'a').filter(tag => attr(tag, 'target') === '_blank')) assert.equal(attr(tag, 'rel'), 'noopener noreferrer');
});

test('contacto, mapa, redes y metadatos', () => {
  for (const value of ['tel:+57%20302-8693069', 'mailto:quynzatechnologies@gmail.com', 'Calle 116 #18-45 of. 502', 'Bogotá D.C., Colombia']) assert.ok(html.includes(value), value);
  for (const tag of tags(previous, 'a').filter(tag => /https:\/\/(?:wa\.me|www\.facebook\.com|www\.instagram\.com)/.test(tag))) assert.ok(tags(html, 'a').some(current => attr(current, 'href') === attr(tag, 'href')));
  const map = tags(html, 'iframe')[0], oldMap = tags(previous, 'iframe')[0];
  assert.equal(tags(html, 'iframe').length, 1);
  for (const key of ['src', 'loading', 'referrerpolicy', 'allowfullscreen']) assert.equal(attr(map, key), attr(oldMap, key), key);
  assert.ok(attr(map, 'title')); assert.equal(attr(map, 'width'), null); assert.equal(attr(map, 'style'), null);
  assert.match(html, /<title>Contacto \| Quynza Technologies<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.ok(html.includes('rel="canonical" href="https://quynza.co/contact/"'));
  assert.ok(html.includes('property="og:url" content="https://quynza.co/contact/"'));
  for (const name of ['og:title', 'og:description', 'twitter:title', 'twitter:description', 'twitter:card']) assert.match(html, new RegExp(`(?:name|property)="${name}" content="[^"]+"`));
  for (const name of ['property="og:image"', 'name="twitter:image"']) assert.ok(html.includes(`${name} content="https://quynza.co/img/logo-hor.png"`));
  assert.ok(fs.existsSync(path.join(frontend, 'img/logo-hor.png')));
});

test('estados locales y distribución adaptable', () => {
  for (const selector of ['#contact-response .alert', '#contact-response .alert-success', '#contact-response .alert-warning', '#contact-response .alert-danger', '.contact-submit:hover:not(:disabled)', '.contact-submit:disabled', '.contact-submit:focus-visible', '.contact-skip:focus', '.contact-location iframe']) assert.ok(css.includes(selector), selector);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*\.85fr\)\s+minmax\(0,\s*1\.15fr\)/);
  assert.match(css, /@media\s*\(max-width:\s*50rem\)/);
  assert.match(css, /\.contact-location iframe\s*\{[^}]*width:\s*100%/);
  assert.doesNotMatch(css.match(/\.contact-location iframe\s*\{[^}]*\}/)[0], /min-width\s*:/);
  assert.doesNotMatch(css, /(?:^|})\s*(?:html|body|html\s*,\s*body)\s*\{[^}]*overflow(?:-x)?\s*:\s*(?:hidden|clip)/i);
});
