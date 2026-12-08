// Simula los eventos relevantes; no sustituye la revisión en navegador.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/frontend/js/load_html_created.js'), 'utf8');

async function scenario(desktop) {
  const listeners = new Map();
  const media = { matches: desktop, addEventListener() {} };
  let focused = null;
  const summary = name => ({ setAttribute() {}, focus() { focused = name; } });
  const menuSummary = summary('menu'), groupSummary = summary('grupo');
  const group = { contains: () => false, matches: () => false, addEventListener() {} };
  function details(parent, control) {
    return { open: true, parentElement: parent, querySelector: s => s === 'summary' ? control : { contains: () => false },
      addEventListener(name, fn) { listeners.set(control === menuSummary ? 'menu:' + name : 'grupo:' + name, fn); } };
  }
  const menu = details({ classList: { contains: () => false } }, menuSummary);
  const item = details({ classList: { contains: () => true } }, groupSummary);
  group.querySelector = () => item;
  const nav = { classList: { add() {} }, contains: () => true,
    querySelector: () => menu,
    querySelectorAll: s => s === '.q-nav__group' ? [group] : s === 'details' ? [menu, item] : [] };
  const container = { innerHTML: '', querySelector: () => nav };
  const document = { readyState: 'complete', activeElement: null,
    getElementById: id => id === 'header-nav-main-container' ? container : null, addEventListener() {} };
  const window = { location: { pathname: '/' }, matchMedia: query => query.includes('min-width') ? media : { matches: false } };
  vm.runInNewContext(source, { window, document, console, fetch: async () => ({ ok: true, text: async () => '' }) });
  await new Promise(resolve => setImmediate(resolve));
  function escape(target) {
    let prevented = false, stopped = false;
    listeners.get(target + ':keydown')({ key: 'Escape', preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
    return { prevented, stopped };
  }
  item.open = true;
  assert.deepEqual(escape('grupo'), { prevented: true, stopped: true });
  assert.equal(item.open, false);
  assert.equal(focused, 'grupo');
  focused = null;
  assert.deepEqual(escape('menu'), { prevented: !desktop, stopped: !desktop });
  assert.equal(menu.open, desktop);
  assert.equal(focused, desktop ? null : 'menu');
}

(async () => { await scenario(false); await scenario(true); })().catch(error => { console.error(error); process.exitCode = 1; });
