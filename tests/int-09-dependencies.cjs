const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, 'src', 'frontend', p), 'utf8');
function files(dir) { return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => { const p=path.join(dir,e.name); return e.isDirectory() ? (e.name === '.git' ? [] : files(p)) : [p]; }); }
const html = files(path.join(root, 'src', 'frontend')).filter(p => p.endsWith('.html')).map(p => [path.relative(path.join(root, 'src', 'frontend'),p),fs.readFileSync(p,'utf8')]);
const tags = html.flatMap(([p,s]) => [...s.matchAll(/<(?:script|link)\b[^>]*>/gi)].map(m => [p,m[0]]));
const relevant = /(?:code\.jquery\.com\/jquery-|bootstrapcdn\.com\/bootstrap\/|cdn\.jsdelivr\.net\/npm\/(?:chart\.js|chartjs-chart-matrix|skulpt)@|cdnjs\.cloudflare\.com\/ajax\/libs\/ace\/|use\.fontawesome\.com\/releases\/v5\.11\.2)/i;
const filtered = tags.filter(([,t])=>relevant.test(t));
let fails=0;
function test(id, label, fn) { try { fn(); console.log(`${id} OK ${label}`); } catch(e) { fails++; console.error(`${id} FAIL ${label}: ${e.message}`); } }
test('T01','versiones antiguas ausentes en etiquetas',()=>{ for(const [,t] of tags) assert.doesNotMatch(t,/jquery-3\.1\.1|bootstrap\/3\.3\.7/i); });
test('T02','versiones coherentes',()=>{ assert.ok(filtered.length); for(const [,t] of filtered) { if(/code\.jquery\.com/.test(t)) assert.match(t,/jquery-3\.7\.1\.min\.js/); if(/bootstrapcdn\.com/.test(t)) assert.match(t,/bootstrap\/3\.4\.1\//); } });
test('T03','dependencias retiradas',()=>{for(const [,t] of tags) assert.doesNotMatch(t,/jquery-cookie|waypoints|counter-up|jquery-parallax|crypto-js/i);});
test('T04','jQuery antes de Bootstrap',()=>{for(const [p,s] of html) { const b=s.indexOf('bootstrap/3.4.1/js/'); if(b>=0) assert.ok(s.indexOf('jquery-3.7.1.min.js')>=0 && s.indexOf('jquery-3.7.1.min.js')<b,p); }});
test('T05','HTTPS y versiones exactas',()=>{for(const [p,t] of filtered) { assert.match(t,/(?:src|href)="https:\/\//,p); assert.match(t,/(?:3\.7\.1|3\.4\.1|4\.5\.1|3\.0\.7|1\.2\.0|1\.23\.4|v5\.11\.2)/,p); }});
test('T06','atributos SRI presentes (no verifica bytes)',()=>{for(const [p,t] of filtered) {assert.match(t,/integrity="sha384-[A-Za-z0-9+/]{64}"/,p); assert.match(t,/crossorigin="anonymous"/,p);}});
test('T07','analítica usa visualizaciones HTML sin dependencias gráficas externas',()=>{const s=read('admin/stats_admin.html'); assert.doesNotMatch(s,/chart\.js|chartjs-chart-matrix|<canvas\b/i); assert.match(s,/id="analytics-states"/); assert.match(s,/id="analytics-courses"/);});
test('T08','Skulpt y Ace conservados',()=>{const s=read('products/curso_micropython/contenido/index.html'); for(const a of ['skulpt@1.2.0/dist/skulpt.min.js','skulpt@1.2.0/dist/skulpt-stdlib.js','ace/1.23.4/ace.js']) assert.ok(s.includes(a),a);});
test('T09','iframe de mapa conservado',()=>{const s=read('contact/index.html'); assert.match(s,/<iframe[^>]+google\.com\/maps\/embed/); assert.doesNotMatch(s,/maps\.googleapis\.com\/maps\/api\/js|YOUR_API_KEY|function initMap|kit\.fontawesome\.com/);});
test('T10','alcance histórico de INT-09: archivos protegidos sin cambios',()=>{const protectedFile=p=>/^(?:js\/(?:auth|progreso|course_data|loader_|skulpt_runner)|products\/curso_[^/]+\/contenido\/(?!index\.html$|ejercicios\.html$)|.*\.json$)/.test(p.replace(/\\/g,'/')); const changed=execFileSync('git',['diff','--no-renames','--name-only','-z','5f8c73823ad1cee614711f15107a613508f8ecac','714262e370ddba4335d3858ba73132e41bda6415','--'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean); assert.deepEqual(changed.filter(protectedFile),[]); });
const int09Html = [
  "404.html",
  "admin/courses_admin.html",
  "admin/dashboard_admin.html",
  "admin/login_admin.html",
  "admin/messages_admin.html",
  "admin/stats_admin.html",
  "contact/index.html",
  "index.html",
  "products/curso_ia/index.html",
  "products/curso_iot/contenido/index.html",
  "products/curso_iot/index.html",
  "products/curso_iot/login.html",
  "products/curso_logica/contenido/index.html",
  "products/curso_logica/index.html",
  "products/curso_logica/login.html",
  "products/curso_micropython/contenido/ejercicios.html",
  "products/curso_micropython/contenido/index.html",
  "products/curso_micropython/index.html",
  "products/curso_micropython/login.html",
  "products/entrenadoresp32/index.html",
  "products/entrenadorlogica/index.html",
  "products/index.html",
  "products/tractomula/index.html",
  "quehacemos/anterior.html",
  "quehacemos/index.html",
  "quienessomos/anterior.html",
  "quienessomos/index.html",
  "servicios/consultoria_ia/index.html",
  "servicios/consultoria_robotica/index.html",
  "servicios/escaner_3d/index.html",
  "servicios/impresion_3d/index.html",
  "servicios/index.html",
  "servicios/sistemas_embebidos/index.html"
];
const utf8 = new TextDecoder('utf-8', { fatal: true });
const baselineCommit = '5f8c73823ad1cee614711f15107a613508f8ecac';
test('T11','UTF-8 valido en los HTML intervenidos',()=>{ for(const p of int09Html) { try { utf8.decode(fs.readFileSync(path.join(root,'src','frontend',p))); } catch { assert.fail(p + ': UTF-8 invalido'); } } });
test('T12','charset UTF-8 temprano en documentos completos',()=>{ for(const p of int09Html) { const bytes=fs.readFileSync(path.join(root,'src','frontend',p)); const s=bytes.toString('latin1'); if(!/<(?:!doctype\s+html|html)\b/i.test(s)) continue; const head=/<head\b[^>]*>/i.exec(s); assert.ok(head,p + ': falta head'); const end=/<\/head\s*>/i.exec(s); const meta=/<meta\s+[^>]*charset\s*=\s*["']?\s*utf-?8\b[^>]*>/i.exec(s); assert.ok(meta && end && meta.index >= head.index + head[0].length && meta.index + meta[0].length <= Math.min(end.index,1024),p + ': falta charset UTF-8 temprano'); } });
// Compara texto HTML, omitiendo scripts, estilos, comentarios y etiquetas de dependencias.
const visibleText = s => s.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
test('T13','contenido textual conservado frente a HEAD de INT-09',()=>{ for(const p of int09Html) { const baseline=execFileSync('git',['show',baselineCommit + ':' + p],{cwd:root,encoding:'utf8'}); const finalVersion=execFileSync('git',['show','714262e370ddba4335d3858ba73132e41bda6415:' + p],{cwd:root,encoding:'utf8'}); assert.equal(visibleText(finalVersion),visibleText(baseline),p); } });
console.log('Comprobaciones estáticas: no verifican los bytes de CDN ni compatibilidad en navegador.');
process.exitCode=fails ? 1 : 0;
