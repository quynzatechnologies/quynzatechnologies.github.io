const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const read = f => fs.readFileSync(require('path').join(__dirname, '..', f.startsWith('tests/') ? f : 'src/frontend/' + f), 'utf8');
const courses = ['iot', 'logica', 'micropython'];
const future = '2099-01-01T00:00:00Z';
const structure = {estructura:[{id:'inicio',titulo:'Inicio',archivo:'inicio.html'}]};
const response = (role, ids = courses, expiresAt = future) => ({ok:true,status:200,data:{role,user:{id:'1',username:'alice'},expiresAt,...(role === 'student' ? {courseIds:ids} : {})}});
function sessionEnv(result) {
  const store = {};
  const window = {crypto, name:'', navigator:{locks:{request:(_n,_o,fn)=>fn({})}}, localStorage:{getItem:k=>store[k] ?? null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]}, QuynzaAPI:{request:async()=>result}};
  vm.runInNewContext(read('js/auth_session.js'), {window});
  return window.QuynzaSession;
}
function guardEnv(course, ids = courses, expiresAt = future, operation = async()=>({ok:true})) {
  const nodes = {}, handlers = {}, redirects = [];
  for (const id of ['all','auth-guard-status','auth-guard-message','auth-guard-retry']) nodes[id] = {hidden:id === 'all',addEventListener(){}};
  const doc = {documentElement:{dataset:{authRole:course === 'admin' ? 'admin' : 'student',authCourse:course}},getElementById:id=>nodes[id],addEventListener:(n,f)=>handlers[n]=f};
  const identity = {ok:true,role:course === 'admin' ? 'admin' : 'student',user:{id:'1',username:'alice'},courseIds:ids,expiresAt,generation:'g'};
  const win = {QuynzaSession:{invalidate(){},isBlocked:()=>false,generation:()=>({ok:true,value:'g'}),getSession:async()=>identity,withSharedSession:(_r,f)=>f()},QuynzaAPI:{request:operation},location:{replace:x=>redirects.push(x)},addEventListener(){}};
  vm.runInNewContext(read('js/auth_guard.js'),{window:win,document:doc});
  return {guard:win.QuynzaAuthGuard,nodes,redirects,start:()=>win.QuynzaAuthGuard.check()};
}
function services(ids = courses, op = async()=>({ok:false,type:'network'})) {
  let identity = {role:'student',user:{id:'1',username:'alice'},courseIds:ids};
  const values = {}, cache = {course_json_iot:JSON.stringify(structure)}, calls=[];
  const storage = {getItem:k=>values[k] ?? null,setItem:(k,v)=>values[k]=v};
  const guard = {isAuthorized:()=>!!identity,identity:()=>identity,hasCourseAccess:id=>!!identity && identity.courseIds.includes(id),request:async(...args)=>{calls.push(args);return op(...args)}};
  const c = {window:null,QuynzaAuthGuard:guard,localStorage:storage,sessionStorage:{getItem:k=>cache[k]??null,setItem:(k,v)=>cache[k]=v},document:{getElementById:()=>null},AbortController,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>structure})};
  c.window=c; vm.createContext(c);
  for (const f of ['course_data','progreso_api','progreso_state']) vm.runInContext(read('js/'+f+'.js'),c);
  return {c,values,calls,change:x=>identity=x};
}
async function main() {
  let failures=0;
  async function test(id,fn){try{await fn();console.log(id+' OK')}catch(e){failures++;console.error(id+' FALLO',e)}}
  await test('I01',async()=>{const s=sessionEnv(response('student',['iot','micropython']));const r=await s.getSession('student');assert.deepEqual(Array.from(r.courseIds),['iot','micropython']);r.courseIds.pop();assert.equal(s.identity('student').courseIds.length,2);const x=s.identity('student');x.courseIds.pop();assert.equal(s.identity('student').courseIds.length,2)});
  await test('I02',async()=>{assert.equal((await sessionEnv(response('student',[])).getSession('student')).ok,true);for(const ids of [undefined,null,['iot','iot'],['IOT'],[3]]){const r=response('student',ids);if(ids===undefined)delete r.data.courseIds;assert.equal((await sessionEnv(r).getSession('student')).ok,false)}});
  await test('I03',async()=>{assert.equal((await sessionEnv(response('admin')).getSession('admin')).ok,true);const e=guardEnv('admin');await e.start();assert.equal(e.guard.isAuthorized(),true)});
  await test('I04',async()=>{const src=read('tests/int-02.1-resiliencia.cjs').split('(async () => {')[0];const c={require: p => p === './helpers/gen-03i4-r2-historical.cjs' ? require('./helpers/gen-03i4-r2-historical.cjs') : require(p),console,AbortController,TextEncoder,setTimeout,clearTimeout,URLSearchParams};vm.createContext(c);vm.runInContext(src+'\nthis.harness=harness;this.response=response;',c);for(const course of courses){let body;const h=c.harness(course,async(_u,o)=>{body=JSON.parse(o.body);return c.response(200,JSON.stringify({message:'Usuario registrado con éxito'}))});await h.submit('register-form');assert.deepEqual(Object.keys(body).sort(),['code','course_id','password','username']);assert.equal(body.course_id,course)}});
  await test('I05',()=>{const window={};vm.runInNewContext(read('js/api_client.js'),{window});const m=window.QuynzaAPI.errorMessage;assert.match(m({type:'http',status:400,data:{error:'Código inválido o incompatible'}},true),/código/i);assert.match(m({type:'http',status:409},true),/usuario/);assert.match(m({type:'http',status:429},true),/intentos/);for(const x of [{type:'timeout'},{type:'network'},{type:'unexpected'},{status:503}])assert.match(m(x,true),/podría haberse creado/)});
  await test('I06',async()=>{for(const course of [...courses,'micropython']){const e=guardEnv(course,[course]);await e.start();assert.equal(e.nodes.all.hidden,false);assert.equal(e.guard.hasCourseAccess(course),true)}for(const path of ['products/curso_iot/contenido/index.html','products/curso_logica/contenido/index.html','products/curso_micropython/contenido/index.html','products/curso_micropython/contenido/ejercicios.html'])assert.match(read(path),/data-auth-course=/)});
  await test('I07',async()=>{const e=guardEnv('iot',[]);await e.start();assert.equal(e.nodes.all.hidden,true);assert.equal(e.guard.isAuthorized(),false);assert.equal(e.redirects.length,0)});
  await test('I08',async()=>{const e=services();const r=await e.c.QuynzaCourseData.load('iot','/x');assert.equal(r.ok,false);assert.equal(r.source,null);assert.equal(r.availability,'unknown');assert.equal(e.calls.length,1)});
  await test('I09',async()=>{for(const r of [{ok:false,type:'http',status:403},{ok:false,type:'unexpected',status:404},{ok:false,type:'http',status:503,data:{code:'COURSE_ACCESS_UNAVAILABLE'}}]){const e=services(courses,async()=>r);assert.equal((await e.c.QuynzaCourseData.load('iot','/x')).ok,false)}for(const r of [{ok:false,type:'http',status:403,data:{code:'COURSE_ACCESS_DENIED'}},{ok:false,type:'http',status:503,data:{code:'COURSE_ACCESS_UNAVAILABLE'}}]){const g=guardEnv('iot',['iot'],future,async()=>r);await g.start();await g.guard.request('/progreso');assert.equal(g.nodes.all.hidden,true);assert.equal(g.guard.isAuthorized(),false);assert.equal(g.redirects.length,0)}const e=services([]);assert.equal((await e.c.QuynzaCourseData.load('iot','/x')).ok,false);assert.equal(e.calls.length,0)});
  await test('I10',async()=>{const e=services([]);e.values['progreso_local_v2:1:iot']='pending';assert.equal(await e.c.ProgresoState.init('iot',structure.estructura),null);assert.equal((await e.c.ProgresoAPI.obtenerProgreso('iot')).ok,false);assert.equal(e.c.ProgresoState.getState('iot'),null);assert.equal(e.values['progreso_local_v2:1:iot'],'pending');assert.equal(e.calls.length,0)});
  await test('I11',async()=>{let resolve;const e=services(courses,()=>new Promise(r=>resolve=r));const p=e.c.QuynzaCourseData.load('iot','/x');e.change(null);resolve({ok:false,type:'network'});assert.equal((await p).ok,false);const x=services(courses,()=>new Promise(r=>resolve=r));const pending=x.c.ProgresoState.init('iot',structure.estructura);x.change(null);resolve({ok:true,data:{ultima_leccion:null,completadas:[],registros:[]}});assert.equal(await pending,null);assert.equal(Object.keys(x.values).length,0)});
  await test('I12',async()=>{const e=guardEnv('iot',['iot'],'2000-01-01T00:00:00Z');await e.start();assert.equal(e.guard.isAuthorized(),false);const x=services();x.change({role:'student',user:{id:'2'},courseIds:[]});assert.equal(x.c.ProgresoState.getState('iot'),null)});
  if(failures)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
