// Comprobaciones focalizadas sin navegador ni red; se ejecutan solo a petición.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resources } = require('./resources.cjs');
const { loadResources, localResponse, matchesSri } = require('./resource-cache.cjs');
const { parseMetadata, metadataSri, validateSri } = require('./prepare-resources.cjs');

const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'src/frontend/products/curso_micropython/contenido/index.html'), 'utf8');
const launcher = fs.readFileSync(path.join(__dirname, 'preview-launcher.cjs'), 'utf8');
assert.equal(resources.length, 6);
assert.equal(new Set(resources.map(item => item.url)).size, 6);
assert.deepEqual(resources.map(item => item.file), ['jquery-3.7.1.min.js', 'ace.js', 'skulpt.min.js', 'skulpt-stdlib.js', 'mode-python.js', 'theme-chrome.js']);
for (const item of resources.slice(1, 4)) {
  assert.ok(html.includes(`src="${item.url}" integrity="${item.sri}"`), item.file);
}
assert.match(launcher, /serviceWorkers: 'block'/);
assert.match(launcher, /routeWebSocket\('\*\*\/\*', ws => ws\.close\(\)\)/);
assert.match(launcher, /net\.createServer\(socket => socket\.destroy\(\)\)/);
assert.match(launcher, /proxy: \{ server:/);
assert.match(launcher, /route\.abort\('blockedbyclient'\)/);
assert.match(launcher, /createMockApi\(scenarios\[name\], frontendRoot\)/);
assert.match(launcher, /ENTORNO DE DESARROLLO/);
assert.doesNotMatch(launcher, /route\.fetch\s*\(/);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quynza-preview-check-'));
try {
  const data = Buffer.from('recurso simulado');
  const sri = 'sha384-' + crypto.createHash('sha384').update(data).digest('base64');
  for (const algorithm of ['sha256', 'sha384', 'sha512']) {
    const value = algorithm + '-' + crypto.createHash(algorithm).update(data).digest('base64');
    assert.equal(matchesSri(data, value), true);
    validateSri(data, value, 'module.js');
  }
  const metadata = parseMetadata(Buffer.from(JSON.stringify({ name: 'ace', version: '1.23.4',
    files: ['module.js', 'nested/module.js'], sri: { 'module.js': sri, 'nested/module.js': sri } })));
  assert.equal(metadataSri(metadata, 'nested/module.js'), sri);
  assert.throws(() => parseMetadata(Buffer.from('{')), /JSON inválida/);
  assert.throws(() => parseMetadata(Buffer.from(JSON.stringify({ ...metadata, version: undefined }))), /versión inesperada/);
  assert.throws(() => parseMetadata(Buffer.from(JSON.stringify({ ...metadata, sri: undefined }))), /Campo SRI ausente/);
  assert.throws(() => metadataSri(metadata, 'missing.js'), /Archivo no encontrado/);
  assert.throws(() => metadataSri({ ...metadata, sri: {} }, 'module.js'), /Campo SRI ausente/);
  assert.throws(() => validateSri(data, 'sha1-YWJj', 'module.js'), /Algoritmo o formato SRI/);
  assert.throws(() => validateSri(data, 'sha512-YWJj', 'module.js'), /Algoritmo o formato SRI/);
  assert.throws(() => validateSri(Buffer.from('alterado'), sri, 'module.js'), /Discrepancia de integridad/);
  const entries = [ { file: 'main.js', url: 'https://example.invalid/main.js', sri },
    { file: 'module.js', url: 'https://example.invalid/module.js' } ];
  fs.writeFileSync(path.join(dir, 'integrity.json'), JSON.stringify({ 'main.js': sri, 'module.js': sri }));
  fs.writeFileSync(path.join(dir, 'main.js'), data);
  fs.writeFileSync(path.join(dir, 'module.js'), data);
  const verified = loadResources(dir, entries);
  assert.equal(matchesSri(data, sri), true);
  assert.equal(matchesSri(data, 'sha384-incorrecto'), false);
  const response = localResponse(entries[0].url, 'GET', verified);
  assert.deepEqual(response.body, data);
  assert.equal(response.headers['access-control-allow-origin'], '*');
  assert.match(response.headers['content-type'], /^application\/javascript/);
  assert.equal(localResponse(entries[0].url, 'HEAD', verified).body.length, 0);
  assert.equal(localResponse(entries[0].url + '?extra=1', 'GET', verified), null);
  assert.equal(localResponse('https://example.invalid/other.js', 'GET', verified), null);
  assert.equal(localResponse(entries[0].url, 'POST', verified), null);
  fs.writeFileSync(path.join(dir, 'module.js'), 'alterado');
  assert.throws(() => loadResources(dir, entries), /Integridad incorrecta.*prepare-resources/);
  fs.unlinkSync(path.join(dir, 'module.js'));
  assert.throws(() => loadResources(dir, entries), /ausente o inválida.*prepare-resources/);
  fs.writeFileSync(path.join(dir, 'module.js'), data);
  fs.writeFileSync(path.join(dir, 'integrity.json'), JSON.stringify({ 'main.js': 'sha384-mal', 'module.js': sri }));
  assert.throws(() => loadResources(dir, entries), /SRI registrado incompatible/);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('Comprobaciones de recursos locales completadas.');
