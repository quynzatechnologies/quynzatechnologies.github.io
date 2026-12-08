'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');

if (!process.argv.includes('--edge')) {
  console.log('EDGE NO EJECUTADA: se requiere --edge');
  process.exit(0);
}
const root = path.resolve(__dirname, '..', 'src', 'frontend');
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
if (!edge) { console.error('EDGE NO EJECUTADA: Microsoft Edge no disponible'); process.exit(1); }

// This probe runs before either application script; all service fetches are synthetic.
function probe() {
  const nativeFetch = window.fetch.bind(window), calls = [], violations = [], errors = [];
  const scenario = new URL(location.href).searchParams.get('case');
  let resolveDelayed;
  document.addEventListener('securitypolicyviolation', e => { if (e.effectiveDirective === 'form-action') violations.push('form-action'); });
  window.addEventListener('error', e => { if (/\/js\/(contact|api_client)\.js(?:\?|$)/.test(e.filename || '')) errors.push(String(e.message)); }, true);
  window.addEventListener('unhandledrejection', e => { if (/\/js\/(contact|api_client)\.js/.test(String(e.reason && e.reason.stack))) errors.push(String(e.reason)); });
  window.fetch = (url, opts = {}) => {
    const target = new URL(typeof url === 'string' ? url : url.url, location.href);
    if (target.origin === location.origin && opts.method !== 'POST') return nativeFetch(url, opts);
    calls.push({ url: target.href, method: opts.method, credentials: opts.credentials, headers: opts.headers, body: opts.body });
    if (target.href !== 'https://api.quynza.co/api/contact' || opts.method !== 'POST') {
      violations.push('fetch bloqueado: ' + target.href); return Promise.reject(Error('bloqueado'));
    }
    if (scenario === 'network') return Promise.reject(Error('fallo simulado'));
    if (scenario === 'delay') return new Promise(resolve => { resolveDelayed = () => resolve(new Response('{"success":true}', {status:200})); });
    const status = scenario === 'rate' ? 429 : scenario === 'uncertain' ? 503 : scenario === 'created' ? 201 : scenario === 'html' ? 500 : 200;
    const body = scenario === 'rate' ? '{}' : scenario === 'uncertain' ? '{"code":"PERSISTENCE_UNCONFIRMED"}' : scenario === 'empty' ? '{}' : scenario === 'html' ? '<img src=x onerror=alert(1)>' : '{"success":true}';
    return Promise.resolve(new Response(body, {status, headers: scenario === 'rate' ? {'Retry-After':'12'} : {}}));
  };
  const check = (condition, message) => { if (!condition) throw Error(message); };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const byId = id => document.getElementById(id);
  const fill = () => { for (const [id, value] of Object.entries({name:'Maria Perez', email:'test@example.com', phone:'+57 1234567890', company:'Ejemplo', subject:'soporte', message:'Mensaje sintetico de prueba', hp:''})) byId(id).value = value; byId('privacy').checked = true; };
  const submit = () => byId('contact-form').dispatchEvent(new Event('submit', {bubbles:true, cancelable:true}));
  const message = () => byId('contact-response').textContent;
  async function run() {
    const form = byId('contact-form'), button = byId('contact-submit-btn'), region = byId('contact-response');
    check(form.getAttribute('method').toLowerCase() === 'post', 'method POST');
    if (scenario === 'missing') { check(button.disabled && /no está disponible/i.test(message()), 'cliente ausente'); return; }
    check(!button.disabled && window.QuynzaAPI && typeof window.QuynzaAPI.request === 'function', 'inicialización');
    if (scenario === 'init') return;
    if (scenario === 'validation') {
      for (const [id, value] of [['name',''], ['email','a..b@example.com'], ['privacy',false], ['hp','bot']]) {
        fill(); if (id === 'privacy') byId(id).checked = value; else byId(id).value = value;
        submit(); await wait(20); check(calls.length === 0, 'validación ' + id); if (id !== 'hp') check(message().length > 0, 'aviso ' + id);
      }
      return;
    }
    if (scenario === 'access') {
      const ids = [...form.querySelectorAll('[id]')].map(e => e.id);
      check(new Set(ids).size === ids.length && ids.every(id => document.querySelectorAll('[id="' + id + '"]').length === 1), 'identificadores únicos');
      for (const id of ['name','email','phone','company','subject','message','privacy']) check(byId(id).labels && byId(id).labels.length > 0, 'etiqueta ' + id);
      check(region.getAttribute('role') === 'status' && region.getAttribute('aria-live') === 'polite' && region.getAttribute('aria-atomic') === 'true', 'región accesible');
      fill(); byId('name').value = ''; submit(); check(/nombre/i.test(message()), 'mensaje de validación en región');
      fill(); byId('email').value = 'incorrecto'; submit(); check(/correo/i.test(message()), 'cambio de mensaje en región'); return;
    }
    fill(); submit();
    if (scenario === 'delay') { check(button.disabled && calls.length === 1, 'botón durante solicitud'); submit(); submit(); check(calls.length === 1, 'solicitudes concurrentes'); resolveDelayed(); }
    await wait(150);
    check(calls.length === 1, 'cantidad de solicitudes');
    const call = calls[0], body = JSON.parse(call.body);
    check(call.url === 'https://api.quynza.co/api/contact' && call.method === 'POST' && call.credentials === 'omit', 'ruta, método o credenciales');
    check(call.headers['Content-Type'] === 'application/json' && body.privacyAccepted === true && body.hp === '' && body.source_page === '/contact/' && body.email === 'test@example.com', 'JSON enviado');
    if (scenario === 'success' || scenario === 'delay') {
      check(/Hemos recibido tu mensaje/i.test(message()), 'confirmación'); check(byId('name').value === '' && byId('message').value === '' && !byId('privacy').checked, 'limpieza'); check(!button.disabled, 'botón al terminar');
    } else {
      check(!/Hemos recibido tu mensaje/i.test(message()), 'confirmación falsa'); check(byId('name').value === 'Maria Perez' && byId('message').value === 'Mensaje sintetico de prueba' && byId('privacy').checked, 'conservación');
      if (scenario === 'rate') { check(/12 segundos/.test(message()), 'Retry-After'); submit(); await wait(100); check(calls.length === 1 && /esperar/i.test(message()), 'bloqueo local'); }
      else { check(/podría haberse recibido/i.test(message()), 'advertencia de incertidumbre'); await wait(300); check(calls.length === 1, 'reintento automático'); }
      check(!region.querySelector('img,script') && !/onerror|<img/i.test(message()), 'HTML inseguro');
    }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    let result = {scenario, ok:true};
    try { await run(); check(violations.length === 0, violations.join(', ')); check(errors.length === 0, errors.join(', ')); } catch (e) { result = {scenario, ok:false, error:String(e.stack || e), calls, violations, errors}; }
    try { await nativeFetch('/__report', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(result)}); } catch (_) {}
  });
}

async function main() {
  let receive;
  const html = fs.readFileSync(path.join(root,'contact/index.html'), 'utf8');
  assert.match(html, /<button\b(?=[^>]*\bid="contact-submit-btn")(?=[^>]*\bdisabled\b)[^>]*>/i, 'botón inicialmente deshabilitado');
  const server = http.createServer((req,res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__report' && req.method === 'POST') {
      let body=''; req.on('data', c => { body += c; if (body.length > 50000) req.destroy(); });
      req.on('end', () => { try { receive?.(JSON.parse(body)); } catch (_) {} res.writeHead(204).end(); }); return;
    }
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    if (url.pathname === '/contact/') {
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end(html.replace(/<head>/i, '<head><script>(' + probe.toString() + ')();</script>')); return;
    }
    if (url.pathname === '/js/api_client.js' && missing) { res.writeHead(404).end(); return; }
    let file;
    try { file=path.resolve(root, '.' + decodeURIComponent(url.pathname)); } catch (_) { res.writeHead(400).end(); return; }
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err,data) => { if (err) {res.writeHead(404).end();return;} if (file.endsWith('.js')) res.setHeader('Content-Type','application/javascript; charset=utf-8'); res.end(data); });
  });
  let missing = false;
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  let failed=0;
  const scenarios = [['E01','init'],['E01','missing'],['E02','validation'],['E03','success'],['E04','delay'],['E05','rate'],['E06','uncertain'],['E07','created'],['E07','empty'],['E07','html'],['E07','network'],['E08','access']];
  try {
    console.log('Node ' + process.version);
    const version = spawnSync(edge,['--version'],{encoding:'utf8',timeout:5000});
    console.log('Edge ' + (version.stdout || version.stderr || 'versión no disponible').trim());
    for (const [id, scenario] of scenarios) {
      const profile=fs.mkdtempSync(path.join(os.tmpdir(),'quynza-contact-edge-')); let child;
      missing = scenario === 'missing';
      try {
        const result = await new Promise(resolve => {
          let settled=false; const finish = r => {if (!settled) {settled=true;clearTimeout(timer);resolve(r);}};
          receive = r => { if (r.scenario === scenario) finish(r); };
          const timer=setTimeout(() => finish({ok:false,error:'tiempo agotado'}),25000);
          child=spawn(edge,['--headless','--disable-gpu','--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run','--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=<-loopback>;127.0.0.1','--user-data-dir='+profile,`http://127.0.0.1:${server.address().port}/contact/?case=${scenario}`],{stdio:'ignore'});
          child.once('error',e=>finish({ok:false,error:'inicio de Edge: '+e.message})); child.once('exit',()=>finish({ok:false,error:'Edge terminó antes del informe'}));
        });
        if (!result.ok) {failed++;console.error(id+' '+scenario+' FALLO: '+JSON.stringify(result));} else console.log(id+' '+scenario+' OK');
      } finally {
        receive=null;
        if (child && child.pid) { if (process.platform === 'win32') spawnSync('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:5000}); else child.kill(); }
        if (child && child.exitCode === null && child.signalCode === null) await Promise.race([new Promise(r=>child.once('close',r)),new Promise(r=>setTimeout(r,5000))]);
        try { fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200}); } catch (e) { failed++; console.error('Limpieza de perfil falló: '+e.message); }
      }
    }
  } finally { await new Promise(resolve=>server.close(resolve)); }
  if (failed) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
