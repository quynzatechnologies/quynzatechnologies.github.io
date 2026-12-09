const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { scenarios } = require('./fixtures/mock-scenarios.cjs');
const { backendOrigin, createMockApi } = require('./fixtures/mock-api.cjs');
const { loadResources, localResponse } = require('./resource-cache.cjs');

const name = process.argv[2];
const port = Number(process.argv[3] ?? 5500);
if (!Object.hasOwn(scenarios, name) || process.argv.length > 4 ||
    !Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Uso: bash scripts/run_local.sh [--scenario <escenario>] [--port <puerto>]');
  console.error('Escenarios: ' + Object.keys(scenarios).join(', '));
  process.exit(1);
}
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) {
  console.error('Falta Playwright. Instálalo con: cd devtools/preview && npm install && npx playwright install chromium');
  process.exit(1);
}
if (!fs.existsSync(chromium.executablePath())) {
  console.error('Falta Chromium de Playwright. Instálalo con: cd devtools/preview && npx playwright install chromium');
  process.exit(1);
}

const frontendRoot = fs.realpathSync(path.resolve(__dirname, '../../src/frontend'));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    let file = path.resolve(frontendRoot, '.' + pathname);
    if (file !== frontendRoot && !file.startsWith(frontendRoot + path.sep)) throw new Error('Fuera de la raíz');
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    file = fs.realpathSync(file);
    if (!file.startsWith(frontendRoot + path.sep) || !fs.statSync(file).isFile()) throw new Error('Fuera de la raíz');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (_) { res.writeHead(404).end(); }
});
// Defensa adicional para cualquier tráfico de Chromium que no pase por route().
const denyProxy = net.createServer(socket => socket.destroy());
const listen = (instance, listenPort = 0) => new Promise((resolve, reject) => {
  instance.once('error', reject);
  instance.listen(listenPort, '127.0.0.1', () => { instance.removeListener('error', reject); resolve(); });
});

let browser;
let browserClose;
let stopping = false;
let notifyStop;
const stopped = new Promise(resolve => { notifyStop = resolve; });
function closeBrowser() {
  if (browserClose) return browserClose;
  if (!browser || !browser.isConnected()) return Promise.resolve();
  browserClose = browser.close();
  return browserClose;
}
function stop(signal) {
  if (stopping) return;
  stopping = true;
  process.exitCode = signal === 'SIGINT' ? 130 : 143;
  console.log('\nCerrando la previsualización local...');
  notifyStop();
  void closeBrowser().catch(() => {});
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
function checkStopping() {
  if (stopping) throw new Error('Previsualización detenida.');
}

async function main() {
  const api = createMockApi(scenarios[name], frontendRoot);
  try {
    const educationalResources = loadResources();
    try { await listen(server, port); }
    catch (error) {
      if (error.code === 'EADDRINUSE') throw new Error(`El puerto ${port} está ocupado. Elige otro con --port.`);
      throw error;
    }
    checkStopping();
    await listen(denyProxy);
    checkStopping();
    const origin = `http://127.0.0.1:${server.address().port}`;
    try {
      browser = await chromium.launch({ headless: false, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
        proxy: { server: `http://127.0.0.1:${denyProxy.address().port}`, bypass: '127.0.0.1' },
        args: ['--disable-background-networking', '--disable-quic', '--disable-sync',
          '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'] });
    } catch (error) {
      if (!stopping) console.error('Comprueba el entorno gráfico y las bibliotecas de Chromium. En Linux: cd devtools/preview && npx playwright install-deps chromium');
      throw error;
    }
    checkStopping();
    const disconnected = new Promise(resolve => browser.once('disconnected', resolve));
    const context = await browser.newContext({ serviceWorkers: 'block' });
    checkStopping();
    context.on('page', page => page.on('close', () => {
      if (context.pages().length === 0 && browser.isConnected()) void closeBrowser().catch(() => {});
    }));
    await context.routeWebSocket('**/*', ws => ws.close());
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && ['GET', 'HEAD'].includes(request.method())) { await route.continue(); return; }
      const resource = localResponse(request.url(), request.method(), educationalResources);
      if (resource) { await route.fulfill(resource); return; }
      if (url.origin !== backendOrigin) { await route.abort('blockedbyclient'); return; }
      const method = request.method();
      const intendedMethod = method === 'OPTIONS' ? request.headers()['access-control-request-method'] : method;
      if (!api.endpoint(url, intendedMethod)) {
        console.warn(`Solicitud de backend sin simulación bloqueada: ${method} ${url.pathname}`);
        await route.abort('blockedbyclient'); return;
      }
      if (scenarios[name].unavailable) { await route.abort('failed'); return; }
      const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
        'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type',
        'cache-control': 'no-store' };
      if (method === 'OPTIONS') { await route.fulfill({ status: 204, headers }); return; }
      let body = null;
      try { body = request.postDataJSON(); } catch (_) { /* El contrato responderá 400 o 401. */ }
      const result = api.handle(url, method, body, request.headers());
      if (!result || result.unavailable) { await route.abort('blockedbyclient'); return; }
      if (result.headers?.['retry-after'] && /^\d+$/.test(result.headers['retry-after'])) {
        headers['retry-after'] = result.headers['retry-after'];
        headers['access-control-expose-headers'] = 'retry-after';
      }
      await route.fulfill({ status: result.status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(result.data) });
    });
    await context.addInitScript(() => {
      if (window !== window.top) return;
      const mount = () => {
        if (!document.documentElement || document.getElementById('quynza-preview-indicator')) return;
        const host = document.createElement('div');
        host.id = 'quynza-preview-indicator';
        host.style.cssText = 'all:initial;position:fixed;right:8px;bottom:8px;z-index:2147483647;pointer-events:none';
        const shadow = host.attachShadow({ mode: 'closed' });
        const label = document.createElement('div');
        label.textContent = 'ENTORNO DE DESARROLLO — DATOS SIMULADOS';
        label.style.cssText = 'font:600 10px/1.3 sans-serif;letter-spacing:.02em;color:#fff;background:#374151;padding:5px 8px;border:1px solid #fff;border-radius:4px;box-shadow:0 1px 4px #0006';
        shadow.appendChild(label);
        document.documentElement.appendChild(host);
      };
      if (document.documentElement) mount();
      else document.addEventListener('DOMContentLoaded', mount, { once: true });
    });
    const page = await context.newPage();
    checkStopping();
    console.log(`Escenario: ${name}. Solo datos simulados. Cierra el navegador o usa Ctrl+C para terminar.`);
    const initialPath = scenarios[name].admin ? '/admin/login_admin.html' : '/portal-academico/';
    console.log('Local: ' + origin + initialPath);
    await page.goto(origin + initialPath);
    await Promise.race([disconnected, stopped]);
  } finally {
    try { await closeBrowser(); }
    finally {
      if (server.listening) await new Promise(resolve => server.close(resolve));
      if (denyProxy.listening) await new Promise(resolve => denyProxy.close(resolve));
    }
  }
}
main().catch(error => {
  if (!stopping) {
    console.error('No se pudo iniciar la previsualización:', error.message);
    process.exitCode = 1;
  }
});
