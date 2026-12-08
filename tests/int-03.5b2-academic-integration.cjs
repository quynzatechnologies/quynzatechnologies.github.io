const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = p => fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') ? p : 'src/frontend/' + p), 'utf8');
const courses = ['iot', 'logica', 'micropython'];
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise(resolve => setImmediate(resolve));
function element() {
  return { hidden:false, dataset:{}, style:{}, children:[], classList:{add(){},remove(){}}, setAttribute(){}, appendChild(x){this.children.push(x);}, addEventListener(name,fn){this[name]=fn;}, querySelector(){return null;}, remove(){} };
}
function loader(course, options = {}) {
  const elements = {}, handlers = {}, calls = [], identity = {role:'student',user:{id:'u',username:'Verificado'}};
  let authorized = true;
  const structure = {estructura:[{id:'inicio',titulo:'Inicio',archivo:'inicio.html'},{id:'otra',titulo:'Otra',archivo:'otra.html'}]};
  const state = {ultima_leccion:null,completadas:new Set()};
  const document = {title:'',getElementById(id){return elements[id] ||= element();},createElement:element,querySelector(){return null;},querySelectorAll(){return [];},addEventListener(n,fn){handlers[n]=fn;}};
  const guard = {ready:()=>options.ready || Promise.resolve(), isAuthorized:()=>authorized, identity:()=>authorized ? (options.identity || identity) : null};
  const ctx = {console,document,URLSearchParams,history:{pushState(...a){calls.push(['history',...a]);}},location:{search:''},scrollTo(){},QuynzaAuthGuard:guard,
    QuynzaCourseData:{load:async()=>{calls.push(['structure']);return options.structure ? options.structure() : {ok:true,data:structure};}},
    ProgresoState:{init:async()=>{calls.push(['init']);return options.init ? options.init() : state;},getState:()=>state,onLessonChange:(...a)=>calls.push(['visit',...a]),toggleCompletado:(...a)=>{calls.push(['toggle',...a]);state.completadas.add(a[1]);}},
    fetch:options.fetch || (async()=>({ok:true,text:async()=>'<p>Lección</p>'}))};
  ctx.window=ctx; vm.createContext(ctx);vm.runInContext(read(`js/loader_${course}.js`),ctx);
  return {ctx, calls, elements, start:()=>handlers.DOMContentLoaded(), block:()=>{authorized=false;}, identity};
}
function logoutEnv(result, course='iot') {
  const calls=[], location={replace:url=>calls.push(['redirect',url])};
  const session={block:r=>calls.push(['session-block',r]),logout:r=>{calls.push(['logout',r]);return result;}};
  const ctx={window:{QuynzaSession:session,QuynzaAuthGuard:{block:()=>calls.push(['guard-block'])},location},document:{documentElement:{dataset:{authLogin:`/portal-academico/`}}}};
  vm.runInNewContext(read('js/logout_student.js'),ctx);return {calls,close:()=>ctx.window.cerrarSesion()};
}
async function run(){
 let failures=0;
 async function test(id,fn){try{await fn();console.log(id+' OK');}catch(e){failures++;console.error(id+' FALLO',e);}}
 await test('B01',()=>{for(const c of courses){const h=read(`products/curso_${c}/contenido/index.html`);assert.match(h,/data-auth-role="student"/);assert.ok(h.includes(`data-auth-login="/portal-academico/"`));assert.match(h,/id="all" hidden/);assert.match(h,/#all\[hidden\][\s\S]*?display:\s*none/);for(const id of ['auth-guard-status','auth-guard-message','auth-guard-retry'])assert.ok(h.includes(`id="${id}"`));const names=['api_client','auth_session','auth_guard','course_data','progreso_api','progreso_state','logout_student',`loader_${c}`];let positions=names.map(n=>h.indexOf(`/js/${n}.js`));assert.ok(positions.every(x=>x>=0));assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));for(const n of names)assert.equal(h.split(`/js/${n}.js`).length,2);}});
 await test('B02',async()=>{for(const c of courses){let d=deferred(),e=loader(c,{ready:d.promise});let p=e.start();await tick();assert.equal(e.calls.length,0);d.resolve();await p;assert.deepEqual(e.calls.slice(0,2).map(x=>x[0]),['structure','init']);}});
 await test('B03',async()=>{for(const c of courses){for(const type of ['absent','denied','network']){let handlers={},els={},redirects=[];let doc={documentElement:{dataset:{authRole:'student',authLogin:'/login'}},getElementById(id){return els[id] ||= element();},addEventListener(n,f){handlers[n]=f;}};let win={addEventListener(){},location:{replace(x){redirects.push(x);}},QuynzaSession:{invalidate(){},isBlocked(){return false;},getSession:async()=>({ok:false,type})}};let g={window:win,document:doc};vm.runInNewContext(read('js/auth_guard.js'),g);let e=loader(c,{ready:win.QuynzaAuthGuard.ready()});e.start();handlers.DOMContentLoaded();await tick();await tick();assert.equal(e.calls.length,0);assert.equal(els.all.hidden,true);assert.equal(redirects.length,type==='absent'?1:0);}let e=loader(c,{identity:{role:'admin',user:{id:'a'}}});await e.start();assert.equal(e.calls.length,0);}});
 await test('B04',async()=>{for(const c of courses){let e=loader(c);await e.start();await tick();assert.equal(e.elements['usuario-curso'].textContent,'👤 Verificado');assert.ok(e.calls.some(x=>x[0]==='visit'));}});
 await test('B05',async()=>{for(const c of courses){for(const phase of ['structure','init']){let d=deferred(),e=loader(c,{[phase]:()=>d.promise});let p=e.start();await tick();e.block();d.resolve(phase==='structure'?{ok:true,data:{estructura:[]}}:null);await p;assert.equal(e.elements['usuario-curso'],undefined);assert.ok(!e.calls.some(x=>x[0]==='visit'));}}});
 await test('B06',async()=>{for(const c of courses){let e=loader(c);await e.start();await tick();let btn=e.elements.content.children.find(x=>x.id==='btn-completar');assert.ok(btn);btn.click();assert.ok(e.calls.some(x=>x[0]==='toggle'));let visits=e.calls.filter(x=>x[0]==='visit').length;e.ctx.fetch=async()=>({ok:false,status:404});await e.ctx.loadLesson('otra');assert.equal(e.calls.filter(x=>x[0]==='visit').length,visits);assert.match(e.elements.content.innerHTML,/Error cargando contenido/);}});
 await test('B07',async()=>{for(const c of courses){let d=deferred(),e=loader(c,{fetch:()=>d.promise});await e.start();await tick();e.block();d.resolve({ok:true,text:async()=>'<p>tardío</p>'});await tick();await tick();assert.notEqual(e.elements.content?.innerHTML,'<p>tardío</p>');assert.ok(!e.calls.some(x=>x[0]==='visit'));}});
 await test('B08',async()=>{let d=deferred(),e=logoutEnv(d.promise);let p=e.close();e.close();assert.deepEqual(e.calls.map(x=>x[0]),['session-block','guard-block','logout']);assert.equal(e.calls[2][1],'student');d.resolve({ok:true,remoteRevoked:true});await p;let session=read('js/auth_session.js');assert.match(session,/endpoint \+ "\?action=logout"/);assert.match(session,/student: "\/login"/);});
 await test('B09',async()=>{for(const c of courses){for(const result of [{ok:true,remoteRevoked:true},{ok:false,type:'timeout'},{ok:true,remoteRevoked:null}]){let e=logoutEnv(Promise.resolve(result),c);await e.close();assert.equal(e.calls.at(-1)[1],`/portal-academico/?logout=${result.remoteRevoked===true?'confirmed':'uncertain'}`);assert.ok(e.calls.filter(x=>x[1]==='admin').length===0);}let login=require('./helpers/gen-03i4-r2-historical.cjs')(`js/login_${c}.js`);assert.match(login,/isBlocked\("student"\)/);assert.match(login,/logout === "uncertain"/);}const portal=read('js/academico/portal.js');assert.match(portal,/isBlocked\(role\)/);assert.match(portal,/notice === "uncertain"/);assert.doesNotMatch(read('js/logout_student.js'),/localStorage|removeItem|admin/);});
 await test('B10',()=>{for(const c of courses){let s=read(`js/loader_${c}.js`);for(const x of ['buildSidebar','updateBreadcrumbs','updatePrevNext','activateContentLinks','loadInitialLesson','onpopstate','toggleCompletado','highlightCompletedLessons'])assert.ok(s.includes(x));}let h=read('products/curso_micropython/contenido/index.html');assert.match(h,/skulpt.min.js/);assert.match(h,/skulpt-stdlib.js/);assert.match(h,/ace.js/);assert.match(h,/skulpt_runner.js/);assert.match(read('js/loader_micropython.js'),/activarMiniIDEs\(\)/);});
 await test('B11',()=>{const h=read('products/curso_micropython/contenido/ejercicios.html');assert.match(h,/data-auth-role="student"/);assert.match(h,/data-auth-login="\/portal-academico\/"/);assert.match(h,/id="all" hidden/);assert.match(h,/#all\[hidden\][\s\S]*?display:\s*none/);for(const id of ['auth-guard-status','auth-guard-message','auth-guard-retry'])assert.ok(h.includes(`id="${id}"`));const names=['api_client','auth_session','auth_guard','logout_student'];const positions=names.map(n=>h.indexOf(`/js/${n}.js`));assert.ok(positions.every(x=>x>=0));assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));assert.match(h,/onclick="cerrarSesion\(\)"/);assert.equal(fs.existsSync('src/frontend/js/logout_micropython.js'),false);const {spawnSync}=require('node:child_process');const refs=spawnSync('git',['grep','-l','-e','logout_micropython.js','--','*.html','*.js'],{encoding:'utf8'});assert.equal(refs.status,1,refs.stdout+refs.stderr);});
 if(failures)process.exitCode=1;else console.log('B01–B11: 11/11');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
