const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', 'src', 'frontend', p), 'utf8');
const courses = ['iot', 'logica', 'micropython'];
function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function fixture(course, realButton = false) {
  const requests = [], visits = [], events = [], errors = [], writes = [];
  let identity = { role: 'student', user: { id: 'student' } };
  let allowed = true;
  const progress = { completadas: new Set() };
  let progressContext = progress;
  let html = '';
  const content = { get innerHTML() { return html; }, set innerHTML(value) { html = value; delete elements['btn-completar']; },
    appendChild(el) { if (realButton) elements[el.id] = el; }, contains(el) { return elements['btn-completar'] === el; } };
  const elements = { content, 'btn-prev': { style: {}, dataset: {} }, 'btn-next': { style: {}, dataset: {} } };
  const document = { title: '', addEventListener() {}, getElementById: id => elements[id] || null,
    querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, dataset: {},
      addEventListener(type, fn) { this[type] = fn; }, focus() { document.activeElement = this; },
      remove() { if (elements[this.id] === this) delete elements[this.id]; } }) };
  const guard = { isAuthorized: () => !!identity && allowed, identity: () => identity, hasCourseAccess: () => !!identity && allowed };
  const ctx = { document, console: { error: (...a) => errors.push(a) }, URLSearchParams,
    history: { pushState: s => events.push(['history', s.lessonId]) }, location: { search: '' }, scrollTo() {},
    QuynzaAuthGuard: guard, QuynzaSidebarNav: { highlight: (_, id) => events.push(['active', id]) },
    ProgresoState: { getState: () => progressContext, onLessonChange: (_, id) => { const d = deferred(); visits.push({ id, ...d }); return d.promise; },
      toggleCompletado: (_, id) => { writes.push(id); if (realButton) {
        if (progress.completadas.has(id)) progress.completadas.delete(id); else progress.completadas.add(id);
      } } },
    fetch: url => { const d = deferred(); requests.push({ url, ...d }); return d.promise; } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(`js/loader_${course}.js`), ctx);
  vm.runInContext(`ID_TO_NODE = Object.fromEntries(['A','B','C'].map(id => [id, {id, titulo:id, archivo:id+'.html'}])); ORDER=['A','B','C'];`, ctx);
  // Only unrelated DOM construction is replaced; loadLesson and navigation remain real.
  if (!realButton) ctx.insertCompletionButton = (_, id) => { elements['btn-completar'] = { lesson: id, completed: progress.completadas.has(id) }; events.push(['button', id]); };
  ctx.updateBreadcrumbs = id => events.push(['breadcrumbs', id]);
  ctx.activateContentLinks = () => events.push(['links']);
  ctx.highlightCompletedLessons = () => events.push(['completed']);
  if (course === 'micropython') ctx.activarMiniIDEs = () => events.push(['editor', content.innerHTML]);
  function start(id) { return ctx.loadLesson(id); }
  function respond(i, body) { requests[i].resolve({ ok: true, text: () => Promise.resolve(body) }); }
  return { ctx, document, requests, visits, events, errors, writes, elements, content, progress, start, respond,
    changeIdentity: () => { identity = { role: 'student', user: { id: 'other' } }; },
    changeProgress: () => { progressContext = { completadas: new Set() }; },
    block: () => { allowed = false; } };
}
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`OK ${name}`); }
  catch (e) { failures++; console.error(`FAIL ${name}`, e); }
}
async function run() {
  for (const course of courses) {
    await test(`${course} foco del contenido y respuesta obsoleta`, async () => {
      const f = fixture(course, true);
      const first = f.start('A'); f.respond(0, 'A'); await first;
      let focused = 0;
      f.document.activeElement = f.elements['btn-completar'];
      f.document.querySelector = () => ({ setAttribute() {}, focus() { focused++; } });
      const old = f.start('B'), current = f.start('C');
      f.respond(1, 'B'); await old;
      assert.equal(focused, 0); assert.equal(f.content.innerHTML, 'A');
      f.respond(2, 'C'); await current;
      assert.equal(focused, 1); assert.equal(f.content.innerHTML, 'C');
    });
    await test(`${course} reemplazo del botón completado conserva el foco`, async () => {
      const f = fixture(course, true), first = f.start('A'); f.respond(0, 'A'); await first;
      const button = f.elements['btn-completar']; button.focus(); button.click();
      assert.notEqual(f.elements['btn-completar'], button);
      assert.equal(f.document.activeElement, f.elements['btn-completar']);
    });
    await test(`${course} T01 normal y T08 selección`, async () => {
      const f = fixture(course), p = f.start('A'); f.respond(0, 'A'); await p;
      assert.equal(f.content.innerHTML, 'A'); assert.deepEqual(f.visits.map(v => v.id), ['A']);
      assert.deepEqual(f.events.filter(e => e[0] === 'active').map(e => e[1]), ['A']);
      assert.equal(f.elements['btn-completar'].lesson, 'A');
    });
    await test(`${course} T02 B antes de A y T10 sin visita descartada`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('B');
      f.respond(1, 'B'); await b; f.respond(0, 'A'); await a;
      assert.equal(f.content.innerHTML, 'B'); assert.deepEqual(f.visits.map(v => v.id), ['B']);
      assert.deepEqual(f.events.filter(e => e[0] === 'active').map(e => e[1]), ['B']);
      if (course === 'micropython') assert.deepEqual(f.events.filter(e => e[0] === 'editor').map(e => e[1]), ['B']);
    });
    await test(`${course} T03 A mientras B espera`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('B');
      f.respond(0, 'A'); await a; assert.equal(f.content.innerHTML, ''); assert.equal(f.visits.length, 0);
      f.respond(1, 'B'); await b; assert.equal(f.content.innerHTML, 'B');
    });
    await test(`${course} T04 tres selecciones`, async () => {
      for (const order of [[1, 2, 0], [0, 1, 2], [2, 0, 1]]) {
        const f = fixture(course), pending = ['A', 'B', 'C'].map(f.start);
        for (const i of order) { f.respond(i, ['A', 'B', 'C'][i]); await pending[i]; }
        assert.equal(f.content.innerHTML, 'C'); assert.deepEqual(f.visits.map(v => v.id), ['C']);
      }
    });
    await test(`${course} T05 cuerpo tardío`, async () => {
      const f = fixture(course), body = deferred(), a = f.start('A');
      f.requests[0].resolve({ ok: true, text: () => body.promise }); await flush();
      const b = f.start('B'); f.respond(1, 'B'); await b; body.resolve('A'); await a;
      assert.equal(f.content.innerHTML, 'B'); assert.deepEqual(f.visits.map(v => v.id), ['B']);
    });
    await test(`${course} T06 fallo obsoleto`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('B');
      f.respond(1, 'B'); await b; f.requests[0].reject(Error('late')); await a;
      assert.equal(f.content.innerHTML, 'B'); assert.equal(f.errors.length, 0);
    });
    await test(`${course} T07 fallo vigente no recupera A`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('B');
      f.requests[1].resolve({ ok: false, status: 500 }); await b;
      f.respond(0, 'A'); await a; assert.match(f.content.innerHTML, /Error cargando contenido/);
      assert.equal(f.errors.length, 1); assert.equal(f.visits.length, 0);
    });
    await test(`${course} T09 navegación anterior/siguiente`, async () => {
      const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
      f.elements['btn-next'].onclick(); f.elements['btn-next'].onclick();
      f.respond(2, 'B2'); await flush(); f.respond(1, 'B1'); await flush();
      assert.equal(f.content.innerHTML, 'B2'); f.elements['btn-prev'].onclick();
      f.respond(3, 'A2'); await flush(); assert.equal(f.content.innerHTML, 'A2');
    });
    await test(`${course} T11 visita y escritura legítimas, continuación tardía`, async () => {
      const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
      f.ctx.toggleCompletionState(course, 'A'); const b = f.start('B'); f.respond(1, 'B'); await b;
      const before = f.events.length; f.visits[0].resolve({ ok: true }); await flush();
      assert.equal(f.events.length, before); assert.deepEqual(f.visits.map(v => v.id), ['A', 'B']);
      assert.deepEqual(f.writes, ['A']); assert.equal(f.elements['btn-completar'].lesson, 'B');
    });
    await test(`${course} T11b progreso de A durante carga fallida de B`, async () => {
      const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
      f.ctx.toggleCompletionState(course, 'A');
      const stale = f.start('C'), b = f.start('B');
      const before = f.events.length;
      // Simula el estado autorizado reconciliado antes de resolver la visita pendiente.
      f.progress.completadas.add('A'); f.visits[0].resolve({ ok: true }); await flush();
      const during = { content: f.content.innerHTML, button: f.elements['btn-completar'], events: f.events.slice(before) };
      f.requests[2].resolve({ ok: false, status: 500 }); await b;
      f.respond(1, 'C'); await stale;
      assert.deepEqual(f.writes, ['A']);
      assert.equal(f.progress.completadas.has('A'), true);
      assert.equal(during.content, 'A'); assert.equal(during.button.lesson, 'A');
      assert.match(f.content.innerHTML, /Error cargando contenido/);
      assert.equal(f.elements['btn-completar'], undefined);
      assert.equal(f.errors.length, 1); assert.deepEqual(f.visits.map(v => v.id), ['A']);
      assert.deepEqual(f.events.filter(e => e[0] === 'active').map(e => e[1]), ['A']);
      assert.ok(during.events.some(e => e[0] === 'completed'), 'el progreso reconciliado debe actualizar el menú mientras A sigue visible');
      assert.equal(during.button.completed, true);
    });
    await test(`${course} R2 visita de A durante carga exitosa de B`, async () => {
      const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
      const b = f.start('B'), before = f.events.length;
      f.progress.completadas.add('A'); f.visits[0].resolve({ ok: true }); await flush();
      assert.equal(f.content.innerHTML, 'A'); assert.equal(f.elements['btn-completar'].completed, true);
      assert.ok(f.events.slice(before).some(e => e[0] === 'completed'));
      f.respond(1, 'B'); await b;
      assert.equal(f.content.innerHTML, 'B'); assert.equal(f.elements['btn-completar'].lesson, 'B');
      assert.deepEqual(f.visits.map(v => v.id), ['A', 'B']);
    });
    await test(`${course} R2 visita posterior al error o recarga de A`, async () => {
      for (const replacement of ['error', 'same']) {
        const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
        const next = f.start(replacement === 'error' ? 'B' : 'A');
        if (replacement === 'error') f.requests[1].resolve({ ok: false, status: 500 });
        else f.respond(1, 'A nueva');
        await next;
        const before = f.events.length, button = f.elements['btn-completar'];
        f.progress.completadas.add('A'); f.visits[0].resolve({ ok: true }); await flush();
        assert.equal(f.events.length, before); assert.equal(f.elements['btn-completar'], button);
        if (replacement === 'error') assert.match(f.content.innerHTML, /Error cargando contenido/);
        else { assert.equal(f.content.innerHTML, 'A nueva'); assert.equal(button.completed, false); }
      }
    });
    await test(`${course} R2 contexto de visita invalidado`, async () => {
      for (const invalidate of ['identity', 'access', 'progress']) {
        const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
        const before = f.events.length, button = f.elements['btn-completar'];
        if (invalidate === 'identity') f.changeIdentity();
        else if (invalidate === 'access') f.block(); else f.changeProgress();
        f.visits[0].resolve({ ok: true }); await flush();
        assert.equal(f.events.length, before); assert.equal(f.elements['btn-completar'], button);
      }
    });
    await test(`${course} R2 botón eliminado o sustituido`, async () => {
      for (const replacement of [undefined, { lesson: 'externa' }]) {
        const f = fixture(course), a = f.start('A'); f.respond(0, 'A'); await a;
        if (replacement) f.elements['btn-completar'] = replacement; else delete f.elements['btn-completar'];
        f.visits[0].resolve({ ok: true }); await flush();
        assert.equal(f.elements['btn-completar'], replacement);
      }
    });
    await test(`${course} R2 finalización explícita durante carga pendiente`, async () => {
      const f = fixture(course, true), a = f.start('A'); f.respond(0, 'A'); await a;
      const b = f.start('B'); f.elements['btn-completar'].click();
      const button = f.elements['btn-completar'];
      assert.match(button.textContent, /Completado/); assert.deepEqual(f.writes, ['A']);
      const before = f.events.length; f.visits[0].resolve({ ok: true }); await flush();
      assert.ok(f.events.slice(before).some(e => e[0] === 'completed'));
      assert.equal(f.elements['btn-completar'], button);
      f.elements['btn-completar'].click(); assert.deepEqual(f.writes, ['A', 'A']);
      assert.match(f.elements['btn-completar'].textContent, /Marcar/);
      f.respond(1, 'B'); await b; assert.equal(f.content.innerHTML, 'B');
    });
    await test(`${course} T12 contexto cambiado`, async () => {
      const f = fixture(course), a = f.start('A'); f.changeIdentity(); f.respond(0, 'A'); await a;
      assert.equal(f.content.innerHTML, ''); assert.equal(f.visits.length, 0);
      const b = f.start('B'); f.block(); f.requests[1].reject(Error('blocked')); await b;
      assert.equal(f.errors.length, 0);
    });
    await test(`${course} T13 selección repetida`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('A');
      f.respond(1, 'new'); await b; f.respond(0, 'old'); await a;
      assert.equal(f.content.innerHTML, 'new'); assert.equal(f.visits.length, 1);
    });
    await test(`${course} T14 componentes y T15 enlaces accesibles`, async () => {
      const f = fixture(course), a = f.start('A'), b = f.start('B');
      f.respond(0, 'A'); await a; f.respond(1, 'B'); await b;
      assert.deepEqual(f.events.filter(e => e[0] === 'links').length, 1);
      if (course === 'micropython') assert.deepEqual(f.events.filter(e => e[0] === 'editor').map(e => e[1]), ['B']);
      const loader = read(`js/loader_${course}.js`), sidebar = read('js/sidebar_nav.js');
      for (const x of ['aria-label', 'aria-expanded', 'aria-controls', 'onMenuClick', 'activateContentLinks', 'onpopstate']) assert.ok(loader.includes(x));
      for (const x of ['aria-current', 'button.focus()', 'submenu.hidden', 'container.inert']) assert.ok(sidebar.includes(x));
    });
  }
  await test('T16 contratos de progreso existentes', () => {
    const state = read('js/progreso_state.js'), api = read('js/progreso_api.js');
    for (const x of ['reconcile(', 'st.writes[id]', 'st.versions[id]', 'st.remoteReadFailed', 'st.pendientes', 'current(st)', '"visita"', '"estado"']) assert.ok(state.includes(x), x);
    for (const x of ['identity()', 'hasCourseAccess']) assert.ok(api.includes(x), x);
  });
  if (failures) process.exitCode = 1;
}
run().catch(e => { console.error(e); process.exitCode = 1; });
