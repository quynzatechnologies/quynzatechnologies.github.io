const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { resources } = require('./resources.cjs');

const cacheDir = path.join(__dirname, 'resource-cache');
const instructions = 'Prepara o repara la caché desde la raíz: npm --prefix devtools/preview run prepare-resources';

function parseSri(sri) {
  if (typeof sri !== 'string') return null;
  const match = /^(sha256|sha384|sha512)-([A-Za-z0-9+/]+={0,2})$/.exec(sri);
  if (!match) return null;
  const digest = Buffer.from(match[2], 'base64');
  const lengths = { sha256: 32, sha384: 48, sha512: 64 };
  if (digest.length !== lengths[match[1]] || digest.toString('base64') !== match[2]) return null;
  return { algorithm: match[1], digest: match[2] };
}

function matchesSri(bytes, sri) {
  const parsed = parseSri(sri);
  return !!parsed && crypto.createHash(parsed.algorithm).update(bytes).digest('base64') === parsed.digest;
}

function loadResources(dir = cacheDir, entries = resources) {
  try {
    const lock = JSON.parse(fs.readFileSync(path.join(dir, 'integrity.json'), 'utf8'));
    const result = new Map();
    for (const resource of entries) {
      const expected = resource.sri || lock[resource.file];
      if (resource.sri && lock[resource.file] !== resource.sri) throw new Error(`SRI registrado incompatible: ${resource.file}`);
      const bytes = fs.readFileSync(path.join(dir, resource.file));
      if (!matchesSri(bytes, expected)) throw new Error(`Integridad incorrecta: ${resource.file}`);
      result.set(resource.url, bytes);
    }
    return result;
  } catch (error) {
    throw new Error(`Caché educativa ausente o inválida (${error.message}). ${instructions}`);
  }
}

function localResponse(requestUrl, method, verified) {
  if (!['GET', 'HEAD'].includes(method) || !verified.has(requestUrl)) return null;
  return { status: 200, headers: { 'content-type': 'application/javascript; charset=utf-8',
    'access-control-allow-origin': '*', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
    body: method === 'HEAD' ? Buffer.alloc(0) : verified.get(requestUrl) };
}

module.exports = { cacheDir, parseSri, matchesSri, loadResources, localResponse };
