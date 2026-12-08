const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', 'src', 'frontend', p), 'utf8');
const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }

// DOM mínimo: conserva nodos y texto como el navegador; nunca interpreta código curricular como HTML.
class Element {
  constructor(text = '') { this.childNodes = []; this.parentNode = null; this.value = text; this.style = {}; this.dataset = {}; this.handlers = {}; this.classList = { values: new Set(), add: x => this.classList.values.add(x) }; }
  get textContent() { return this.childNodes.length ? this.childNodes.map(x => x.textContent).join('') : this.value; }
  set textContent(x) { this.childNodes = []; this.value = String(x); }
  appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); this.childNodes.push(n); n.parentNode = this; return n; }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i < 0) throw Error('nodo ausente'); this.childNodes.splice(i, 1); n.parentNode = null; return n; }
  set innerHTML(s) {
    assert.ok(!s.includes('CURRICULUM_SENTINEL'), 'el código no debe interpolarse como HTML');
    this.parts = {};
    for (const name of ['editor-python', 'output-python', 'copiar-feedback', 'ejecutar-btn', 'copiar-btn']) this.parts[name] = new Element();
  }
  querySelector(s) { return this.parts[s.slice(1)]; }
  addEventListener(n, f) { this.handlers[n] = f; }
  click() { return this.handlers.click(); }
}
function fixture(options = {}) {
  const blocks = (options.codes || ['\nCURRICULUM_SENTINEL <tag> & "á"\n    print(1)\n']).map(code => { const b = new Element(); b.appendChild(new Element(code)); return b; });
  const editors = [], errors = [], visits = [], requests = [], events = [];
  let activeBlocks = blocks, identity = { role: 'student', user: { id: 's' } };
  let html = '';
  const content = { get innerHTML() { return html; }, set innerHTML(v) { html = v; if (options.lessons) activeBlocks = options.lessons[v] || []; }, contains: () => true };
  const els = { content, 'btn-prev': { style: {}, dataset: {} }, 'btn-next': { style: {}, dataset: {} } };
  const doc = { addEventListener() {}, createElement: () => new Element(), getElementById: id => els[id] || null,
    querySelector: () => null, querySelectorAll: s => s === '.ide-python' ? activeBlocks : [] };
  const ctx = { document: doc, console: { error: (...x) => errors.push(x) }, URLSearchParams,
    history: { pushState: s => events.push(['history', s.lessonId]) }, location: { search: '' }, scrollTo() {},
    navigator: { clipboard: { writeText: async s => events.push(['copy', s]) } }, setTimeout() {}, alert() {},
    QuynzaAuthGuard: { isAuthorized: () => !!identity, identity: () => identity, hasCourseAccess: () => !!identity },
    QuynzaSidebarNav: { highlight: (_, id) => events.push(['active', id]) },
    ProgresoState: { getState: () => progress, onLessonChange: (_, id) => { visits.push(id); return Promise.resolve({ ok: true }); } },
    fetch: () => { const d = deferred(); requests.push(d); return d.promise; } };
  const progress = { completadas: new Set() }; ctx.window = ctx;
  if (!options.noAce) ctx.ace = { edit(id) { const i = Number(id.split('-')[1]); const block = activeBlocks[i]; const target = block.childNodes[block.childNodes.length - 1].parts['editor-python'];
    const editor = { session: { setMode() {} }, setTheme() {}, setValue(v) { this.value = v; }, clearSelection() {}, moveCursorTo() {}, blur() {}, setOptions() { if (options.fail === i) throw Error('Ace'); }, getValue() { return this.value; }, destroy() { this.destroyed = true; } };
    target.env = { editor }; editors[i] = editor; if (options.throwInEdit === i) throw Error('Ace parcial'); return editor; } };
  if (!options.noSk) ctx.Sk = options.sk || { builtinFiles: { files: {} }, configure(o) { this.config = o; }, misceval: { asyncToPromise: fn => Promise.resolve().then(fn) }, importMainWithBody(_, __, code) { ctx.Sk.config.output(code); } };
  vm.createContext(ctx); vm.runInContext(read('js/skulpt_runner.js'), ctx); vm.runInContext(read('js/loader_micropython.js'), ctx);
  vm.runInContext("ID_TO_NODE={A:{archivo:'A',titulo:'A'},B:{archivo:'B',titulo:'B'}}; ORDER=['A','B'];", ctx);
  ctx.insertCompletionButton = () => {}; ctx.updateBreadcrumbs = () => {}; ctx.activateContentLinks = () => {}; ctx.highlightCompletedLessons = () => events.push(['progress']);
  return { ctx, blocks, editors, errors, visits, requests, events, content, setIdentity: x => { identity = x; } };
}
function ide(block) { return block.childNodes[0]; }
let failed = 0;
async function test(name, fn) { try { await fn(); console.log('OK', name); } catch (e) { failed++; console.error('FAIL', name, e); } }
(async () => {
  await test('Ace y Skulpt normales, copia y salida segura', async () => { const f = fixture(); f.ctx.activarMiniIDEs(); const i = ide(f.blocks[0]); assert.equal(f.editors[0].value, '\nCURRICULUM_SENTINEL <tag> & "á"\n    print(1)\n'); i.querySelector('.ejecutar-btn').click(); await tick(); assert.match(i.querySelector('.output-python').textContent, /CURRICULUM_SENTINEL <tag>/); await i.querySelector('.copiar-btn').click(); assert.equal(f.events[0][1], f.editors[0].value); });
  await test('Ace ausente conserva exactamente nodos y espacios', () => { const code = '\n  <script>& á\n    x\n'; const f = fixture({ noAce: true, codes: [code] }); const node = f.blocks[0].childNodes[0]; f.ctx.activarMiniIDEs(); assert.equal(f.blocks[0].textContent, code); assert.equal(f.blocks[0].childNodes[0], node); assert.ok(f.blocks[0].classList.values.has('ide-python-fallback')); });
  await test('fallos parciales se limpian y aíslan', () => { for (const key of ['fail', 'throwInEdit']) { const f = fixture({ [key]: 0, codes: ['\n  primero\n', '\nsegundo\n'] }); f.ctx.activarMiniIDEs(); assert.equal(f.blocks[0].textContent, '\n  primero\n'); assert.equal(f.editors[0].destroyed, true); assert.equal(f.editors[1].value, '\nsegundo\n'); } });
  await test('Skulpt ausente, incompleto o configure falla', async () => { for (const o of [{ noSk: true }, { sk: {} }, { sk: { builtinFiles: { files: {} }, misceval: { asyncToPromise() {} }, importMainWithBody() {}, configure() { throw Error('init'); } } }]) { const f = fixture(o); f.ctx.activarMiniIDEs(); const i = ide(f.blocks[0]); i.querySelector('.ejecutar-btn').click(); await tick(); assert.match(i.querySelector('.output-python').textContent, /no está disponible/); assert.ok(f.editors[0].value); } });
  await test('error Python diferenciado', async () => { const f = fixture(); f.ctx.Sk.importMainWithBody = () => { throw Error('Python'); }; f.ctx.activarMiniIDEs(); const i = ide(f.blocks[0]); i.querySelector('.ejecutar-btn').click(); await tick(); assert.match(i.querySelector('.output-python').textContent, /Error:.*Python/s); });
  await test('navegación, progreso y respuesta obsoleta con fallo de editor', async () => { const f = fixture({ noAce: true, lessons: { A: [new Element('A')], B: [new Element('B')] } }); const a = f.ctx.loadLesson('A'), b = f.ctx.loadLesson('B'); f.requests[1].resolve({ ok: true, text: async () => 'B' }); await b; f.requests[0].resolve({ ok: true, text: async () => 'A' }); await a; await tick(); assert.equal(f.content.innerHTML, 'B'); assert.deepEqual(f.visits, ['B']); assert.ok(f.events.some(x => x[0] === 'active' && x[1] === 'B')); assert.ok(f.events.some(x => x[0] === 'progress')); });
  await test('ejecución tardía no escribe en el editor de la nueva lección', async () => { const first = new Element(); first.appendChild(new Element('primera')); const second = new Element(); second.appendChild(new Element('segunda')); const f = fixture({ lessons: { A: [first], B: [second] } }); const d = deferred(); f.ctx.Sk.misceval.asyncToPromise = () => d.promise; let p = f.ctx.loadLesson('A'); f.requests[0].resolve({ ok: true, text: async () => 'A' }); await p; const old = ide(first).querySelector('.output-python'); ide(first).querySelector('.ejecutar-btn').click(); p = f.ctx.loadLesson('B'); f.requests[1].resolve({ ok: true, text: async () => 'B' }); await p; const current = ide(second).querySelector('.output-python'); d.resolve(); await tick(); assert.equal(old.textContent, '(Sin salida)'); assert.equal(current.textContent, ''); assert.equal(f.content.innerHTML, 'B'); });
  process.exitCode = failed ? 1 : 0;
})();
