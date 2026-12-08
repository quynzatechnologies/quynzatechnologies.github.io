const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8');
const source = read('js/load_html_created.js');
const ids = ['header-nav-main-container', 'footer-main-container', 'footer-copyright-container', 'header-comm-container'];
const urls = ['/html/nav_header_main.html', '/html/footer_main.html', '/html/footer_copyright.html', '/html/header_comm.html'];
const ok = body => ({ ok: true, status: 200, text: async () => body });
const flush = () => new Promise(resolve => setImmediate(resolve));

function environment({ ready = 'loading', present = ids, fetcher = url => ok(url), registration = false } = {}) {
  const nodes = Object.fromEntries(present.map(id => [id, { innerHTML: '', querySelector: () => null }]));
  if (registration) nodes['toggle-register'] = {};
  const listeners = {}, requests = [], errors = [], clicks = [], toggles = [];
  const document = {
    readyState: ready,
    getElementById: id => nodes[id] || null,
    addEventListener(name, fn, options) { (listeners[name] ||= []).push({ fn, once: options && options.once }); }
  };
  const window = { onload: () => 'existing' };
  const context = vm.createContext({ window, document, console: { error: message => errors.push(message) },
    fetch: url => { requests.push(url); return Promise.resolve().then(() => fetcher(url)); },
    $: selector => ({ click: fn => clicks.push(fn), slideToggle: () => toggles.push(selector) }) });
  return { nodes, listeners, requests, errors, clicks, toggles, window,
    run: () => vm.runInContext(source, context),
    dispatch(name) { const current = [...(listeners[name] || [])]; listeners[name] = current.filter(item => !item.once); current.forEach(item => item.fn()); }
  };
}

let failures = 0;
async function test(id, label, fn) {
  try { await fn(); console.log(`${id} OK ${label}`); }
  catch (error) { failures++; console.error(`${id} FAIL ${label}: ${error.stack}`); }
}

(async () => {
  await test('T01', 'no espera window.load', async () => { const e = environment({ready:'interactive'}); e.run(); assert.equal(e.requests.length, 4); await flush(); });
  await test('T02', 'espera DOMContentLoaded si el DOM está cargando', async () => { const e = environment(); e.run(); assert.equal(e.requests.length, 0); e.dispatch('DOMContentLoaded'); assert.equal(e.requests.length, 4); await flush(); });
  await test('T03', 'arranca con DOM ya disponible', async () => { const e = environment({ready:'complete'}); e.run(); assert.equal(e.requests.length, 4); await flush(); });
  await test('T04', 'conserva otros handlers', async () => { const e = environment(); let called = 0; e.listeners.DOMContentLoaded = [{fn: () => called++, once:false}]; const old = e.window.onload; e.run(); e.dispatch('DOMContentLoaded'); assert.equal(called, 1); assert.equal(e.window.onload, old); await flush(); });
  await test('T05', 'una sola inicialización incluso con script repetido', async () => { const e = environment(); e.run(); e.run(); e.dispatch('DOMContentLoaded'); e.dispatch('DOMContentLoaded'); assert.equal(e.requests.length, 4); await flush(); });
  await test('T06', 'solicita solo componentes presentes', async () => { const e = environment({ready:'complete', present:[ids[1], ids[3]]}); e.run(); assert.deepEqual(e.requests, [urls[1], urls[3]]); await flush(); });
  await test('T07', 'inserta respuestas satisfactorias', async () => { const e = environment({ready:'complete'}); e.run(); await flush(); ids.forEach((id, i) => assert.equal(e.nodes[id].innerHTML, urls[i])); });
  await test('T08', 'no inserta cuerpos de error HTTP', async () => { let readBody = false; const e = environment({ready:'complete', fetcher: () => ({ok:false,status:404,text: async () => { readBody = true; return 'error'; }})}); e.run(); await flush(); assert.equal(readBody, false); assert.equal(e.nodes[ids[1]].innerHTML, ''); assert.equal(e.errors.length, 4); });
  await test('T09', 'gestiona errores de red sin exponer detalles', async () => { const e = environment({ready:'complete', present:[ids[1]], fetcher: () => { throw Error('secreto'); }}); e.run(); await flush(); assert.equal(e.errors.length, 1); assert.doesNotMatch(e.errors[0], /secreto/); });
  await test('T10', 'gestiona errores de lectura', async () => { const e = environment({ready:'complete', present:[ids[1]], fetcher: () => ({ok:true,text: async () => { throw Error('lectura'); }})}); e.run(); await flush(); assert.equal(e.nodes[ids[1]].innerHTML, ''); assert.equal(e.errors.length, 1); });
  await test('T11', 'contenedores ausentes son normales', async () => { const e = environment({ready:'complete', present:[]}); e.run(); await flush(); assert.equal(e.requests.length, 0); assert.equal(e.errors.length, 0); });
  await test('T12', 'aísla fallos y no serializa solicitudes', async () => { let release; const pending = new Promise(resolve => { release = resolve; }); const e = environment({ready:'complete', present:[ids[0],ids[1],ids[2]], fetcher: url => url === urls[0] ? pending : url === urls[1] ? Promise.reject(Error()) : ok('pie')}); e.run(); await flush(); assert.equal(e.nodes[ids[2]].innerHTML, 'pie'); assert.equal(e.errors.length, 1); release(ok('nav')); await flush(); assert.equal(e.nodes[ids[0]].innerHTML, 'nav'); });
  await test('T13', 'navegación alternativa local', async () => { const e = environment({ready:'complete', present:[ids[0]], fetcher: () => ({ok:false,status:503})}); e.run(); await flush(); for (const href of ['/', '/products/', '/servicios/', '/cursos/', '/quehacemos/', '/quienessomos/', '/contact/', '/portal-academico/']) assert.ok(e.nodes[ids[0]].innerHTML.includes(`href="${href}"`)); });
  await test('T14', 'control de registro conserva click y slideToggle', async () => { const e = environment({ready:'complete', present:[], registration:true}); e.run(); let prevented = 0; e.clicks[0]({preventDefault: () => prevented++}); assert.equal(prevented, 1); assert.deepEqual(e.toggles, ['#register-form-container']); });
  await test('T15', 'sin duplicación de listener ni componente', async () => { const e = environment({ready:'complete', present:[ids[0]], registration:true}); e.run(); e.run(); await flush(); assert.equal(e.clicks.length, 1); assert.equal(e.requests.length, 1); assert.equal(e.nodes[ids[0]].innerHTML, urls[0]); });
  await test('T16', 'garantías previas conservadas', () => { assert.doesNotMatch(source, /head_config\.html|document\s*\.\s*head\s*\.\s*innerHTML/i); assert.ok(!fs.existsSync(path.join(root, 'src', 'frontend', 'html/head_config.html'))); for (const p of ['tests/fe-rob-01a-initial-render.cjs','tests/int-09-dependencies.cjs']) assert.ok(fs.existsSync(path.join(root,p))); });
  await test('T17', 'fallo al insertar aislado y registro independiente', async () => { const e = environment({ready:'complete', present:[ids[0],ids[1]], registration:true}); Object.defineProperty(e.nodes[ids[1]], 'innerHTML', {set() { throw Error('inserción'); }}); e.run(); await flush(); assert.equal(e.nodes[ids[0]].innerHTML, urls[0]); assert.equal(e.errors.length, 1); assert.equal(e.clicks.length, 1); });
  process.exitCode = failures ? 1 : 0;
})();
