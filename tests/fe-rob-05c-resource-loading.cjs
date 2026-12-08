const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const page = 'products/curso_micropython/contenido/index.html';
const baseline = '799491d588d0e6b0280a2b3cffa3daf24d556773';
const finalCommit = '416f5f76f2e6adf4c7ec82fb1ea400d52d737bb7';
const finalVersion = p => execFileSync('git', ['show', `${finalCommit}:${p}`], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8').replace(/\r\n/g, '\n');
const original = p => execFileSync('git', ['show', `${baseline}:${p}`], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const resources = [
  'https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt.min.js',
  'https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt-stdlib.js',
  'https://cdnjs.cloudflare.com/ajax/libs/ace/1.23.4/ace.js'
];
const scriptTags = s => [...s.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)].map(m => m[0]);
let failures = 0;
function test(label, fn) { try { fn(); console.log('OK ' + label); } catch (e) { failures++; console.error('FAIL ' + label + ': ' + e.message); } }

test('solo se agrega defer a las tres bibliotecas, con URL, SRI, crossorigin, contenido y orden intactos', () => {
  let expected = original(page);
  for (const src of resources) {
    const tags = scriptTags(expected).filter(tag => tag.includes(`src="${src}"`));
    assert.equal(tags.length, 1, src);
    assert.match(tags[0], / integrity="sha384-[A-Za-z0-9+/]{64}" crossorigin="anonymous"><\/script>$/);
    expected = expected.replace(tags[0], tags[0].replace('></script>', ' defer></script>'));
  }
  assert.equal(finalVersion(page), expected);
  const currentTags = scriptTags(read(page));
  const expectedTags = scriptTags(finalVersion(page));
  const stateTag = '<script src="/js/progreso_state.js"></script>';
  const progressTag = '<script src="/js/academico/progress-view.js"></script>';
  const loaderTag = '<script src="/js/loader_micropython.js" defer></script>';
  assert.equal(expectedTags.filter(tag => tag === stateTag).length, 1);
  assert.equal(currentTags.filter(tag => tag === progressTag).length, 1);
  expectedTags.splice(expectedTags.indexOf(stateTag) + 1, 0, progressTag);
  assert.deepEqual(currentTags, expectedTags);
  assert.ok(currentTags.indexOf(stateTag) < currentTags.indexOf(progressTag));
  assert.ok(currentTags.indexOf(progressTag) < currentTags.indexOf(loaderTag));
});

test('dependencias diferidas en orden y sin async, antes de DOMContentLoaded', () => {
  const html = read(page);
  const tags = scriptTags(html);
  const order = ['/js/load_html_created.js', '/js/logout_student.js', '/js/loader_micropython.js', ...resources, '/js/skulpt_runner.js'];
  let previous = -1;
  for (const src of order) {
    const matches = tags.map((tag, i) => tag.includes(`src="${src}"`) ? i : -1).filter(i => i >= 0);
    assert.equal(matches.length, 1, src);
    assert.ok(matches[0] > previous, src);
    assert.match(tags[matches[0]], /\sdefer(?:\s|>)/);
    assert.doesNotMatch(tags[matches[0]], /\sasync(?:\s|=|>)/);
    previous = matches[0];
  }
  assert.equal(tags.filter(t => !/\bsrc=/.test(t)).length, 0, 'no hay scripts inline prematuros');
  const loader = read('js/loader_micropython.js');
  assert.match(loader, /document\.addEventListener\("DOMContentLoaded",\s*async/);
  assert.match(loader, /await QuynzaAuthGuard\.ready\(\)/);
  assert.match(loader, /typeof ace === "undefined"/);
  assert.match(read('js/skulpt_runner.js'), /typeof Sk === "undefined"/);
});

test('guardas, estado, loaders y componentes compartidos conservados', () => {
  for (const p of ['js/api_client.js', 'js/auth_session.js', 'js/auth_guard.js', 'js/course_data.js', 'js/progreso_api.js', 'js/progreso_state.js', 'js/loader_micropython.js', 'js/skulpt_runner.js', 'js/load_html_created.js']) assert.equal(finalVersion(p), original(p), p);
  const html = read(page);
  assert.match(html, /<div id="all" hidden>/);
  assert.match(html, /#all\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(html, /data-auth-role="student" data-auth-course="micropython"/);
});

console.log('Comprobaciones estáticas: no sustituyen el navegador ni verifican bytes CDN.');
process.exitCode = failures ? 1 : 0;
