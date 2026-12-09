const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const source = read('src/frontend/admin/js/messages_admin.js');
const html = read('src/frontend/admin/messages_admin.html');
const css = read('src/frontend/admin/admin.css');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
class Element {
  constructor(tag = 'div') { this.tagName = tag; this.children = []; this.textContent = ''; this.value = ''; this.disabled = false; this.handlers = {}; this.attributes = {}; this.classes = new Set(); this.classList = { add: v => this.classes.add(v), remove: v => this.classes.delete(v), contains: v => this.classes.has(v) }; }
  appendChild(x) { this.children.push(x); return x; }
  replaceChildren(...x) { this.children = x; }
  addEventListener(n, f) { (this.handlers[n] ||= []).push(f); }
  setAttribute(n, v) { this.attributes[n] = v; }
  contains(x) { return this === x || this.children.some(c => c.contains && c.contains(x)); }
  focus() { this.focused = true; }
  click() { for (const f of this.handlers.click || []) f(); }
  set innerHTML(_) { throw Error('No se debe interpretar HTML de mensajes'); }
}
function env(handler, initiallyAuthorized = true) {
  const nodes = {}, documentHandlers = {}, windowHandlers = {}, calls = [];
  const get = id => nodes[id] ||= new Element();
  let allowed = initiallyAuthorized, identity = { user: { username: 'admin' } }, approve = true;
  const guard = { isAuthorized: () => allowed, identity: () => allowed ? identity : null, ready: async () => identity,
    request: async (p, o) => { calls.push([p, o]); return handler(p, o || {}); } };
  const document = { activeElement: null, getElementById: get, createElement: tag => new Element(tag), addEventListener: (n, f) => { documentHandlers[n] = f; } };
  const window = { adminConfirm: async () => approve, addEventListener: (n, f) => { windowHandlers[n] = f; } };
  const context = { document, window, QuynzaAuthGuard: guard, confirm: () => approve, console };
  vm.createContext(context); vm.runInContext(source, context);
  return { context, guard, get, calls, documentHandlers, windowHandlers, setAllowed: v => { allowed = v; }, changeIdentity: () => { identity = { user: { username: 'other' } }; }, approve: v => { approve = v; }, run: code => vm.runInContext(code, context) };
}
const rows = [
  { id: 1, name: 'Ana', email: 'a@example.test', subject: 'soporte', message: 'Primera línea\nSegunda línea', created_at: '2025-01-01T12:00:00Z', read: false },
  { id: 2, name: '<img onerror=alert(1)>', email: 'b@example.test', subject: 'otro', message: '<script>alert(1)</script>\n' + 'x'.repeat(300), created_at: '2026-01-01T12:00:00Z', read: true }
];
const ok = data => ({ ok: true, data });
const items = e => e.get('messages-container').children[0].children;
const text = node => [node.textContent, ...node.children.map(text)].join(' ');
let failures = 0;
async function test(name, fn) { try { await fn(); console.log('OK', name); } catch (e) { failures++; console.error('FAIL', name, e.stack); } }
async function main() {
  await test('estructura protegida, controles y estilos', () => {
    for (const token of ['id="all" hidden', '/js/api_client.js', '/js/auth_session.js', '/js/auth_guard.js', 'id="filter-read"', 'id="message-back"', 'id="messages-total"', 'id="messages-unread"', 'id="messages-read"', 'respuesta podría ser parcial']) assert.ok(html.includes(token), token);
    for (const token of ['white-space: pre-wrap', 'overflow-wrap: anywhere', 'detail-open', ':focus-visible', 'prefers-reduced-motion']) assert.ok(css.includes(token), token);
    assert.doesNotMatch(source, /innerHTML/); assert.match(source, /QuynzaAuthGuard\.request/);
  });
  await test('resumen, orden, filtros y detalle seguro', async () => {
    const e = env(async () => ok(rows.map(x => ({...x})))); await e.context.cargarMensajes();
    assert.equal(e.get('messages-total').textContent, '2'); assert.equal(e.get('messages-unread').textContent, '1'); assert.equal(e.get('messages-read').textContent, '1');
    assert.match(text(items(e)[0]), /<img onerror/); assert.match(text(items(e)[0]), /Leído/);
    items(e)[0].children[0].click(); assert.match(text(e.get('message-detail-content')), /<script>alert\(1\)<\/script>/); assert.equal(e.run('mensajesOriginales[0].read'), true);
    e.get('search-input').value = 'primera'; e.context.filtrarMensajes(); assert.equal(items(e).length, 1); assert.match(text(items(e)[0]), /Ana/);
    e.get('search-input').value = ''; e.get('filter-read').value = 'unread'; e.context.filtrarMensajes(); assert.equal(items(e).length, 1); assert.match(text(items(e)[0]), /Ana/);
    e.get('filter-subject').value = 'otro'; e.context.filtrarMensajes(); assert.match(text(e.get('messages-container')), /filtros/);
    e.get('filter-read').value = ''; e.get('filter-subject').value = ''; e.get('filter-date-from').value = '2026-01-01'; e.context.filtrarMensajes(); assert.equal(items(e).length, 1);
  });
  await test('marcar y eliminar; confirmación y recarga', async () => {
    let data = rows.map(x => ({...x})); const e = env(async (p, o) => { if (p.endsWith('mark-read')) data.find(x => x.id === 1).read = true; if (p.endsWith('delete')) data = data.filter(x => x.id !== 1); return ok(o.method === 'POST' ? { success: true } : data.map(x => ({...x}))); });
    await e.context.cargarMensajes(); e.approve(false); await e.context.eliminarMensaje(1); assert.equal(e.calls.length, 1);
    await e.context.marcarLeido(1); assert.equal(e.get('messages-read').textContent, '2'); assert.equal(e.get('messages-unread').textContent, '0');
    e.approve(true); await e.context.eliminarMensaje(1); assert.equal(e.get('messages-total').textContent, '1');
    assert.deepEqual(JSON.parse(e.calls.find(x => x[0].endsWith('delete'))[1].body), { id: 1 });
  });
  await test('carga, errores y resultado incierto', async () => {
    const gate = deferred(); const e = env(() => gate.promise); const first = e.context.cargarMensajes(); await e.context.cargarMensajes(); assert.equal(e.calls.length, 1); assert.match(e.get('messages-status').textContent, /Cargando/); gate.resolve(ok([])); await first; assert.equal(e.get('messages-total').textContent, '0'); assert.match(text(e.get('messages-container')), /No hay mensajes/);
    const bad = env(async () => ({ok:false,type:'network'})); await bad.context.cargarMensajes(); assert.equal(bad.get('messages-total').textContent, '—'); assert.match(bad.get('messages-status').textContent, /conectar/);
    let count = 0; const uncertain = env(async (p, o) => o.method === 'POST' ? {ok:false,type:'timeout'} : ok(rows.map(x => ({...x})))); await uncertain.context.cargarMensajes(); await uncertain.context.marcarLeido(1); count = uncertain.calls.length; await uncertain.context.marcarLeido(1); assert.equal(uncertain.calls.length, count); assert.match(uncertain.get('messages-status').textContent, /confirmarse/); await uncertain.context.cargarMensajes(); assert.equal(uncertain.run('mensajesInciertos.size'), 0);
    const malformed = env(async () => ok({ data: [] })); await malformed.context.cargarMensajes(); assert.equal(malformed.get('messages-total').textContent, '—'); assert.match(malformed.get('messages-status').textContent, /inválida/);
  });
  await test('solicitudes duplicadas y respuestas de sesión obsoleta', async () => {
    const gate = deferred(); const e = env((p, o) => o.method === 'POST' ? gate.promise : Promise.resolve(ok(rows.map(x => ({...x}))))); await e.context.cargarMensajes();
    const a = e.context.marcarLeido(1); await e.context.eliminarMensaje(1); await e.context.cargarMensajes(); assert.equal(e.calls.length, 2); e.setAllowed(false); gate.resolve(ok({success:true})); await a; assert.equal(e.get('messages-total').textContent, '—'); assert.equal(e.get('messages-container').children.length, 0);
    const late = deferred(), other = env(() => late.promise); const pending = other.context.cargarMensajes(); other.changeIdentity(); late.resolve(ok(rows)); await pending; assert.equal(other.get('messages-total').textContent, '—'); assert.equal(other.get('messages-container').children.length, 0);
    const hidden = deferred(), page = env(() => hidden.promise); const pendingPage = page.context.cargarMensajes(); page.windowHandlers.pagehide(); hidden.resolve(ok(rows)); await pendingPage; assert.equal(page.get('messages-container').children.length, 0);
  });
  await test('espera a la sesión y limpia al cambiar la generación', async () => {
    const session = deferred(); const e = env(async () => ok(rows)); e.guard.ready = () => session.promise;
    const started = e.documentHandlers.DOMContentLoaded(); assert.equal(e.calls.length, 0);
    e.setAllowed(false); session.resolve({user:{username:'admin'}}); await started; assert.equal(e.calls.length, 0);
    const active = env(async () => ok(rows)); await active.context.cargarMensajes();
    active.windowHandlers.storage({key:'quynza-session-generation-admin', oldValue:'a', newValue:'b'});
    assert.equal(active.get('messages-total').textContent, '—'); assert.equal(active.get('messages-container').children.length, 0);
  });
  await test('caducidad de la sesión retira el contenido', async () => {
    const e = env(async () => ok(rows)); await e.context.cargarMensajes();
    let now = 1000, timer; class ClockDate extends Date { static now() { return now; } }
    e.context.Date = ClockDate; e.context.setTimeout = fn => { timer = fn; };
    const identity = e.guard.identity(); identity.expiresAt = new Date(2000).toISOString();
    e.context.vigilarCaducidad(identity); assert.equal(typeof timer, 'function');
    now = 2000; e.setAllowed(false); timer(); assert.equal(e.get('messages-total').textContent, '—');
    assert.equal(e.get('messages-container').children.length, 0);
  });
  await test('simulador aislado en memoria', () => {
    const { createMockAdmin } = require('../devtools/preview/fixtures/mock-admin.cjs'); const api = createMockAdmin({}); const call = (p, method='GET', body) => api.handle(new URL('https://local.test/api/admin/' + p), method, body);
    assert.equal(call('messages/list').status, 401); call('login', 'POST', {username:'admin-demo',password:'admin-local'}); const list = call('messages/list').data; assert.ok(list.some(x => x.read) && list.some(x => !x.read)); assert.ok(list.some(x => x.message.includes('\n') && x.message.includes('<script>'))); call('messages/mark-read','POST',{id:'demo-1'}); assert.equal(call('messages/list').data.find(x=>x.id==='demo-1').read,true); call('messages/delete','POST',{id:'demo-1'}); assert.equal(call('messages/list').data.some(x=>x.id==='demo-1'),false);
  });
  process.exitCode = failures ? 1 : 0;
}
main().catch(e => { console.error(e); process.exitCode = 1; });
