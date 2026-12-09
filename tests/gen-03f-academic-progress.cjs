// DOM, almacenamiento y API simulados; no requiere navegador ni servicios externos.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(`src/frontend/${p}`, 'utf8');
const tree = [
  { id: 'header', titulo: 'Módulo', items: [
    { id: 'a', titulo: 'A', archivo: 'a.html', excluirOrden: true },
    { id: 'b', titulo: 'B', archivo: 'b.html' },
    { id: 'a', titulo: 'Duplicado', archivo: 'a.html' },
    { id: 'heading', titulo: 'Encabezado' }
  ] },
  { id: 'other', titulo: 'Otro', archivo: 'other.html', items: [{ id: 'c', titulo: 'C', archivo: 'c.html' }] }
];
const row = (id, done) => ({ leccion_id: id, completado: done, ultima_visita: '2026-01-01T00:00:00Z' });
class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.attributes = {}; this.hidden = false; this.textContent = ''; this.parent = null; this.classes = new Set(); this.classList = { toggle: (name, yes) => yes ? this.classes.add(name) : this.classes.delete(name) }; }
  appendChild(node) { node.parent = this; this.children.push(node); return node; }
  append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
  insertBefore(node, before) { node.parent = this; this.children.splice(this.children.indexOf(before), 0, node); }
  remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  querySelector(selector) { return selector === '.sidebar' ? this.sidebar : selector === 'ul.current' ? this.root : null; }
}
function setup({ failRead = false, failStorage = false, records = [] } = {}) {
  let session = { role: 'student', user: { id: 'u' }, courseIds: ['iot'] }, reading = !failRead, remote = records, writes = [], handler;
  const guard = { isAuthorized: () => !!session, identity: () => session, hasCourseAccess: id => !!session && session.courseIds.includes(id) };
  const container = new Element('div'), aside = new Element('aside'), root = new Element('ul');
  container.sidebar = aside; aside.root = root; container.appendChild(aside); aside.appendChild(root);
  tree.forEach(() => root.appendChild(new Element('li')));
  const button = new Element('button'); button.dataset.lesson = 'a';
  const document = { createElement: tag => new Element(tag), getElementById: id => id === 'btn-completar' ? button : null };
  const api = {
    obtenerProgreso: async () => reading ? { ok: true, data: { registros: remote, ultima_leccion: null } } : { ok: false },
    guardarProgreso: async (course, payload) => {
      writes.push({ course, payload });
      if (handler) return handler(payload);
      const saved = row(payload.leccion_id, payload.completado ?? false);
      remote = [...remote.filter(r => r.leccion_id !== saved.leccion_id), saved];
      return { ok: true, data: { data: [saved] } };
    }
  };
  const context = { document, localStorage: { getItem() { if (failStorage) throw Error('storage'); return null; }, setItem() { if (failStorage) throw Error('storage'); } }, QuynzaAuthGuard: guard, ProgresoAPI: api };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read('js/progreso_state.js'), context);
  vm.runInContext(read('js/academico/progress-view.js'), context);
  const state = context.ProgresoState, view = context.QuynzaAcademicProgress;
  return { state, view, container, aside, root, button, writes, reading: value => { reading = value; }, remote: value => { remote = value; }, handler: value => { handler = value; }, session: value => { session = value; } };
}
const snapshot = e => ({ panel: e.aside.children[0], detail: e.aside.children[0].children[1], bar: e.aside.children[0].children[2], status: e.aside.children[0].children[3] });
const mount = async e => { await e.state.init('iot', tree); e.view.mount('iot', tree, e.container, () => {}); };

test('currículo vacío, parcial y completo, con duplicados, historial y encabezados', () => {
  const { view } = setup();
  const result = (nodes, ids) => JSON.parse(JSON.stringify(view.summarize(nodes, new Set(ids))));
  assert.deepEqual(result([], []), { completed: 0, total: 0, percent: 0 });
  assert.deepEqual(result(tree, ['a', 'old', 'heading']), { completed: 1, total: 4, percent: 25 });
  assert.deepEqual(result(tree, ['a', 'b', 'other', 'c']), { completed: 4, total: 4, percent: 100 });
  assert.deepEqual(result([tree[0]], ['a', 'old']), { completed: 1, total: 2, percent: 50 });
});

test('una lección deshabilitada conserva su historial sin permitir escrituras', async () => {
  const e = setup({records:[row('a', true)]});
  const curriculum = [{id:'module',titulo:'Módulo',archivo:'module.html',enabled:false,items:[{id:'a',titulo:'A',archivo:'a.html',enabled:true}]}];
  let state = await e.state.init('iot', curriculum);
  assert.equal(state.completadas.has('a'), true);
  assert.equal(state.registros.a.completado, true);
  assert.equal(state.allLessons.includes('a'), false);
  await e.state.onLessonChange('iot', 'a');
  await e.state.toggleCompletado('iot', 'a');
  assert.equal(e.writes.length, 0);
  curriculum[0].enabled = true;
  state = await e.state.init('iot', curriculum);
  assert.equal(state.allLessons.includes('a'), true);
  assert.equal(state.completadas.has('a'), true);
});

test('currículo vacío oculta la barra y evita representar un porcentaje', async () => {
  const e = setup();
  await e.state.init('iot', []);
  e.view.mount('iot', [], e.container, () => {});
  assert.match(snapshot(e).detail.textContent, /Sin lecciones/);
  assert.equal(snapshot(e).bar.hidden, true);
  assert.doesNotMatch(snapshot(e).detail.textContent, /%/);
});

test('marcar, desmarcar, respuesta autoritativa y contadores sin duplicación', async () => {
  const e = setup({ records: [row('old', true)] }); await mount(e);
  assert.match(snapshot(e).detail.textContent, /0%.*0 de 4/);
  assert.equal(e.root.children[0].children[0].textContent, '0/2');
  const first = e.state.toggleCompletado('iot', 'a');
  assert.match(snapshot(e).detail.textContent, /25%.*1 de 4/);
  assert.match(snapshot(e).status.textContent, /pendientes/);
  assert.match(e.button.textContent, /Completado/);
  await first;
  assert.match(snapshot(e).status.textContent, /confirmado/);
  await e.state.toggleCompletado('iot', 'a');
  assert.match(snapshot(e).detail.textContent, /0%/);
  assert.match(e.button.textContent, /Marcar/);
  e.view.mount('iot', tree, e.container, () => {});
  assert.equal(e.aside.children.length, 2);
  assert.equal(e.root.children[0].children.length, 1);
  assert.deepEqual(e.writes.map(x => [x.payload.modo, x.payload.completado]), [['estado', true], ['estado', false]]);
  e.handler(() => ({ ok: true, data: { data: [row('b', true)] } }));
  await e.state.onLessonChange('iot', 'b');
  assert.match(snapshot(e).detail.textContent, /25%/);
});

test('lectura fallida, pendientes, almacenamiento y reconciliación', async () => {
  const e = setup({ failRead: true, failStorage: true }); await mount(e);
  assert.match(snapshot(e).detail.textContent, /no disponible/i);
  assert.equal(snapshot(e).bar.hidden, true);
  assert.match(snapshot(e).status.textContent, /leer.*servidor/);
  assert.match(snapshot(e).status.textContent, /Almacenamiento local no disponible/);
  await e.state.toggleCompletado('iot', 'a');
  assert.match(snapshot(e).status.textContent, /pendientes/);
  assert.equal(e.writes.length, 0);
  e.remote([row('b', true)]); e.reading(true);
  await e.state.sincronizar('iot');
  assert.match(snapshot(e).detail.textContent, /50%.*2 de 4/);
  assert.match(snapshot(e).status.textContent, /Almacenamiento local no disponible/);
  assert.equal(e.writes.length, 1);
});

test('observadores aislados y pérdida de sesión o derechos', async () => {
  for (const replacement of [null, { role: 'student', user: { id: 'other' }, courseIds: ['iot'] }, { role: 'student', user: { id: 'u' }, courseIds: [] }]) {
    const e = setup(); await mount(e);
    e.state.subscribe(() => { throw Error('vista'); });
    await e.state.toggleCompletado('iot', 'a');
    assert.equal(e.writes.length, 1);
    e.session(replacement);
    assert.equal(e.state.getState('iot'), null);
    await e.state.toggleCompletado('iot', 'b');
    assert.equal(e.writes.length, 1);
  }
});

test('una nueva identidad no reutiliza el resumen anterior', async () => {
  const e = setup(); await mount(e);
  await e.state.toggleCompletado('iot', 'a');
  e.session({ role: 'student', user: { id: 'other' }, courseIds: ['iot'] });
  e.remote([]);
  await e.state.init('iot', tree);
  assert.match(snapshot(e).detail.textContent, /no disponible/i);
  assert.equal(snapshot(e).bar.hidden, true);
  assert.equal(e.root.children[0].children[0].textContent, '');
});

test('respuesta antigua no revierte el estado mostrado', async () => {
  const e = setup(); await mount(e);
  let resolve;
  e.handler(payload => payload.completado ? new Promise(r => { resolve = r; }) : { ok: true, data: { data: [row('a', false)] } });
  const first = e.state.toggleCompletado('iot', 'a');
  await new Promise(r => setImmediate(r));
  const second = e.state.toggleCompletado('iot', 'a');
  resolve({ ok: true, data: { data: [row('a', true)] } });
  await first;
  assert.match(snapshot(e).detail.textContent, /0%/);
  await second;
  assert.match(e.button.textContent, /Marcar/);
});

test('el botón conserva el foco al alternar y respeta la autorización', () => {
  for (const course of ['iot', 'logica', 'micropython']) {
    let button, allowed = true, toggles = 0;
    const completed = new Set(), identity = { role: 'student', user: { id: 'u' } };
    const content = { appendChild(node) { button = node; }, contains(node) { return node === button; } };
    const document = {
      activeElement: null, addEventListener() {}, querySelectorAll: () => [],
      getElementById: id => id === 'content' ? content : id === 'btn-completar' ? button : null,
      createElement: () => ({ dataset: {}, addEventListener(name, fn) { this[name] = fn; }, remove() { if (button === this) button = null; }, focus() { document.activeElement = this; } })
    };
    const context = { document, history: {}, location: {}, QuynzaAuthGuard: { isAuthorized: () => allowed, identity: () => identity }, ProgresoState: { getState: () => ({ completadas: completed }), toggleCompletado() { toggles++; completed.has('a') ? completed.delete('a') : completed.add('a'); } } };
    context.window = context; vm.createContext(context); vm.runInContext(read(`js/loader_${course}.js`), context);
    context.insertCompletionButton(course, 'a'); button.focus(); button.click();
    assert.equal(document.activeElement, button); assert.match(button.textContent, /Completado/);
    button.click(); assert.equal(document.activeElement, button); assert.match(button.textContent, /Marcar/);
    allowed = false; button.click(); assert.equal(toggles, 2);
  }
});

test('integración protegida y contratos de navegación, foco y persistencia', () => {
  for (const course of ['iot', 'logica', 'micropython']) {
    const html = read(`products/curso_${course}/contenido/index.html`), loader = read(`js/loader_${course}.js`);
    assert.equal((html.match(/academico\/progress-view\.js/g) || []).length, 1);
    assert.equal((html.match(/academic-progress\.css/g) || []).length, 1);
    assert.ok(html.indexOf('id="all" hidden') < html.indexOf(`id="aside-nav-curso-${course}-container"`));
    for (const token of ['QuynzaAcademicProgress.mount', 'authorizedStudent()', 'ProgresoState.getState(', 'hasCourseAccess(', 'lessonRequest', 'presentedLesson', 'restoreFocus', 'btn.focus()', 'toggleCompletado', 'highlightCompletedLessons', 'dataset.originalText', 'aria-expanded', 'aria-controls', 'history.pushState', 'onpopstate']) assert.ok(loader.includes(token), `${course}: ${token}`);
    assert.doesNotMatch(loader.slice(loader.indexOf('function insertCompletionButton'), loader.indexOf('function toggleCompletionState')), /btn\.style/);
  }
  const state = read('js/progreso_state.js'), api = read('js/progreso_api.js');
  for (const token of ['identity() === st.identity', 'hasCourseAccess(st.courseId)', 'st.versions[id] === version', 'st.writes[id]', 'reconcile(st', 'try { callback(courseId); } catch']) assert.ok(state.includes(token), token);
  for (const token of ['/progreso?action=obtener', '/progreso?action=guardar', 'withSharedSession']) assert.ok((api + read('js/auth_guard.js')).includes(token), token);
});
