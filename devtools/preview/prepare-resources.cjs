// Operación explícita en línea. Node conserva la validación TLS predeterminada.
const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');
const { resources, aceMetadataUrl } = require('./resources.cjs');
const { cacheDir, parseSri, matchesSri } = require('./resource-cache.cjs');

function download(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { timeout: 30000, rejectUnauthorized: true }, response => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`HTTP ${response.statusCode}: ${url}`));
        return;
      }
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 20 * 1024 * 1024) response.destroy(new Error(`Recurso demasiado grande: ${url}`));
        else chunks.push(chunk);
      });
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    });
    request.on('timeout', () => request.destroy(new Error(`Tiempo agotado: ${url}`)));
    request.on('error', reject);
  });
}

function parseMetadata(bytes) {
  let metadata;
  try {
    metadata = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new Error('Respuesta JSON inválida de metadatos cdnjs.');
  }
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('Respuesta JSON inválida de metadatos cdnjs: se esperaba un objeto.');
  }
  if (metadata.name !== 'ace' || metadata.version !== '1.23.4') {
    throw new Error('Identidad o versión inesperada en metadatos cdnjs para Ace 1.23.4.');
  }
  if (!Array.isArray(metadata.files) || !metadata.files.every(file => typeof file === 'string')) {
    throw new Error('Lista de archivos ausente o inválida en metadatos cdnjs.');
  }
  if (!metadata.sri || typeof metadata.sri !== 'object' || Array.isArray(metadata.sri)) {
    throw new Error('Campo SRI ausente o inválido en metadatos cdnjs.');
  }
  return metadata;
}

function metadataSri(metadata, file) {
  if (!metadata.files.includes(file)) throw new Error(`Archivo no encontrado en los metadatos cdnjs: ${file}`);
  if (!Object.hasOwn(metadata.sri, file) || metadata.sri[file] == null || metadata.sri[file] === '') {
    throw new Error(`Campo SRI ausente para el archivo en metadatos cdnjs: ${file}`);
  }
  return metadata.sri[file];
}

function validateSri(bytes, sri, file) {
  if (!parseSri(sri)) throw new Error(`Algoritmo o formato SRI no admitido: ${file}`);
  if (!matchesSri(bytes, sri)) throw new Error(`Discrepancia de integridad SRI: ${file}`);
}

async function main() {
  // Solo se consulta cdnjs si el manifiesto contiene recursos sin SRI fijado.
  const metadata = resources.some(resource => !resource.sri)
    ? parseMetadata(await download(aceMetadataUrl)) : null;
  const files = [];
  const lock = {};
  for (const resource of resources) {
    const sri = resource.sri || metadataSri(metadata, resource.file);
    if (!parseSri(sri)) throw new Error(`Algoritmo o formato SRI no admitido: ${resource.file}`);
    const bytes = await download(resource.url);
    validateSri(bytes, sri, resource.file);
    files.push({ file: resource.file, bytes });
    lock[resource.file] = sri;
  }
  // No se publica ningún recurso hasta que todos hayan superado la verificación.
  fs.mkdirSync(cacheDir, { recursive: true });
  for (const item of files) fs.writeFileSync(path.join(cacheDir, item.file), item.bytes);
  fs.writeFileSync(path.join(cacheDir, 'integrity.json'), JSON.stringify(lock, null, 2) + '\n');
  console.log('Caché educativa preparada y verificada en ' + cacheDir);
}

if (require.main === module) {
  main().catch(error => { console.error('No se pudo preparar la caché: ' + error.message); process.exitCode = 1; });
}

module.exports = { parseMetadata, metadataSri, validateSri };
