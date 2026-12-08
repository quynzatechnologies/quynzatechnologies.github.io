const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = name => fs.readFileSync('src/frontend/js/' + name + '.js', 'utf8');
const courses = ['iot','logica','micropython'];
const structure = [{id:'a',archivo:'a.html'},{id:'b',archivo:'b.html'}];
const defer = () => { let resolve; const promise = new Promise(r=>resolve=r); return {promise,resolve}; };
const tick = () => new Promise(r=>setImmediate(r));
const row = (id, completed, date=null) => ({user_id:'A',leccion_id:id,completado:completed,fecha_completado:date,ultima_visita:'2026-01-01T00:00:00Z',tiempo_lectura_seg:0});
const response = r => ({ok:true,data:{message:'Progreso guardado',data:[r]}});
function setup() {
  let session={role:'student',user:{id:'A'},courseIds:[...courses]}, remote={}, handler=null, readOk=true;
  const calls=[], local={};
  const guard={isAuthorized:()=>!!session,identity:()=>session,hasCourseAccess:c=>!!session && session.courseIds.includes(c),request:async(path,options)=>{
    calls.push({path,options});
    if(options.method==='GET') { if(!readOk)return {ok:false,type:'network'}; const rows=Object.values(remote); return {ok:true,data:{ultima_leccion:rows[0]?.leccion_id??null,completadas:rows.filter(x=>x.completado).map(x=>x.leccion_id),registros:rows}}; }
    const body=JSON.parse(options.body); if(handler)return handler(body);
    const old=remote[body.leccion_id], saved={...row(body.leccion_id,body.modo==='visita'?(old?.completado??false):body.completado,old?.fecha_completado??null),ultima_visita:body.ultima_visita};
    remote[body.leccion_id]=saved; return response(saved);
  }};
  const ctx={console,document:{getElementById:()=>null},localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},QuynzaAuthGuard:guard};ctx.window=ctx;
  vm.createContext(ctx); for(const f of ['progreso_api','progreso_state'])vm.runInContext(read(f),ctx);
  return {ctx,calls,local,remote:r=>remote=r,handler:f=>handler=f,readOk:v=>readOk=v,session:v=>session=v,state:ctx.ProgresoState,api:ctx.ProgresoAPI};
}
async function run(){
 let failures=0;
 async function test(id,fn){try{await fn();console.log(id+' OK');}catch(e){failures++;console.error(id+' FALLO',e);}}
 await test('C01',async()=>{for(const c of courses){const e=setup();await e.state.init(c,structure);await e.state.onLessonChange(c,'a');const p=JSON.parse(e.calls.at(-1).options.body);assert.equal(p.modo,'visita');assert.equal(Object.hasOwn(p,'completado'),false);}});
 await test('C02',async()=>{const e=setup();await e.state.init('iot',structure);await e.state.marcarComoCompletado('iot','a');await e.state.toggleCompletado('iot','a');const writes=e.calls.filter(x=>x.options.method==='POST').map(x=>JSON.parse(x.options.body));assert.deepEqual(writes.map(x=>[x.modo,x.completado]),[['estado',true],['estado',false]]);});
 await test('C03',async()=>{const e=setup();for(const p of [{modo:'x',leccion_id:'a'},{modo:'visita',leccion_id:'a',completado:null},{modo:'estado',leccion_id:'a'},{modo:'estado',leccion_id:'a',completado:1}])assert.equal((await e.api.guardarProgreso('iot',p)).ok,false);assert.equal(e.calls.length,0);});
 for(const [id,initial,answer] of [['C04',false,true],['C05',true,false]])await test(id,async()=>{const e=setup();e.remote({a:row('a',initial)});await e.state.init('iot',structure);e.handler(b=>response({...row('a',answer),ultima_visita:b.ultima_visita}));await e.state.onLessonChange('iot','a');assert.equal(e.state.getState('iot').completadas.has('a'),answer);});
 await test('C06',async()=>{for(const d of [null,'2024-01-01T00:00:00Z']){const e=setup();await e.state.init('iot',structure);e.handler(b=>response({...row('a',true,d),ultima_visita:b.ultima_visita}));await e.state.onLessonChange('iot','a');assert.equal(e.state.getState('iot').registros.a.fecha_completado,d);}});
 await test('C07',async()=>{const e=setup(),d=defer();await e.state.init('iot',structure);e.handler(b=>b.modo==='visita'?d.promise:response(row('a',true)));const first=e.state.onLessonChange('iot','a');await tick();const second=e.state.marcarComoCompletado('iot','a');d.resolve(response(row('a',false)));await first;assert.equal(e.state.getState('iot').completadas.has('a'),true);await second;});
 await test('C08',async()=>{const e=setup(),d=defer();await e.state.init('iot',structure);e.handler(b=>b.completado?d.promise:response(row('a',false)));const first=e.state.marcarComoCompletado('iot','a');await tick();const second=e.state.toggleCompletado('iot','a');d.resolve(response(row('a',true)));await first;assert.equal(e.state.getState('iot').pendientes.a,false);await second;assert.equal(Object.hasOwn(e.state.getState('iot').pendientes,'a'),false);});
 await test('C09',async()=>{const e=setup();e.readOk(false);await e.state.init('iot',structure);await e.state.marcarComoCompletado('iot','a');e.readOk(true);await e.state.sincronizar('iot');assert.deepEqual(e.calls.map(x=>x.options.method),['GET','GET','POST']);assert.equal(JSON.parse(e.calls.at(-1).options.body).modo,'estado');});
 await test('C10',async()=>{for(const failure of [{ok:false,type:'network'},{ok:false,type:'timeout'},{ok:true,data:{message:'Progreso guardado',data:[row('a',false)]}},{ok:true,data:{message:'Progreso guardado',data:[{user_id:'A',leccion_id:'a',completado:true}]}},response({...row('a',true),fecha_completado:'inválida'})]){const e=setup();await e.state.init('iot',structure);e.handler(()=>failure);assert.equal((await e.state.marcarComoCompletado('iot','a')).ok,false);await tick();assert.equal(e.calls.filter(x=>x.options.method==='POST').length,1);assert.equal(e.state.getState('iot').pendientes.a,true);}});
 await test('C11',async()=>{for(const replacement of [null,{role:'student',user:{id:'B'},courseIds:courses},{role:'student',user:{id:'A'},courseIds:[]}]){const e=setup(),d=defer();await e.state.init('iot',structure);e.handler(()=>d.promise);const p=e.state.onLessonChange('iot','a');await tick();e.session(replacement);d.resolve(response(row('a',true)));assert.equal((await p).ok,false);assert.equal(e.state.getState('iot'),null);}});
 await test('AISLAMIENTO_CONTEXTO',async()=>{const e=setup(),d=defer();await e.state.init('iot',structure);await e.state.init('logica',structure);e.handler(()=>d.promise);const p=e.state.onLessonChange('iot','a');await tick();const fresh=await e.state.init('iot',structure);d.resolve(response(row('a',true)));assert.equal((await p).ok,false);assert.equal(fresh.completadas.has('a'),false);assert.equal(e.state.getState('logica').completadas.has('a'),false);});
 await test('VISITAS_E_HISTORIAL',async()=>{const e=setup(),d=defer();e.remote({old:row('old',true)});const st=await e.state.init('iot',structure);e.handler(()=>d.promise);const first=e.state.onLessonChange('iot','a');await tick();const newest='2099-01-01T00:00:00Z';st.registros.a.ultima_visita=newest;st.ultima_leccion='b';d.resolve(response(row('a',false)));await first;assert.equal(st.registros.a.ultima_visita,newest);assert.equal(st.ultima_leccion,'b');assert.equal(st.registros.old.completado,true);});
 await test('C12',async()=>{for(const course of courses){
   const waits=[],session={role:'student',user:{id:'A'}},st={completadas:new Set()}, links=['a','b'].map(id=>({dataset:{lesson:id},textContent:id,classList:{add(){},remove(){}},appendChild(x){this.indicator=x;}}));
   let button=null, allowed=true; const content={set innerHTML(value){button=null;},appendChild(x){button=x;},contains(x){return x===this || (x!==null && x===button);}};
   const doc={getElementById:id=>id==='content'?content:id==='btn-completar'?button:null,querySelector:()=>null,querySelectorAll:s=>s==='.sidebar a[data-lesson]'?links:[],createElement:()=>({style:{},dataset:{},addEventListener(){},remove(){if(button===this)button=null;}}),addEventListener(){}};
   const ctx={console,document:doc,history:{pushState(){}},location:{},scrollTo(){},fetch:async()=>({ok:true,text:async()=>'<p>lección</p>'}),QuynzaAuthGuard:{isAuthorized:()=>true,identity:()=>session,hasCourseAccess:()=>allowed},ProgresoState:{getState:()=>st,onLessonChange:()=>{const d=defer();waits.push(d);return d.promise;}}};ctx.window=ctx;
   vm.createContext(ctx);vm.runInContext(read('loader_'+course),ctx);
   vm.runInContext("ID_TO_NODE={a:{archivo:'a',titulo:'A'},b:{archivo:'b',titulo:'B'}}; updateBreadcrumbs=()=>{}; updatePrevNext=()=>{}; highlightActiveLesson=()=>{}; activateContentLinks=()=>{};"+(course==='micropython'?"activarMiniIDEs=()=>{};":""),ctx);
   await ctx.loadLesson('a');st.completadas.add('a');waits[0].resolve({ok:true});await tick();assert.match(button.textContent,/Completado/);assert.ok(links[0].indicator);
   await ctx.loadLesson('a');await ctx.loadLesson('b');const bButton=button;waits[1].resolve({ok:true});await tick();assert.equal(button,bButton);assert.match(button.textContent,/Marcar/);allowed=false;st.completadas.add('b');waits[2].resolve({ok:true});await tick();assert.equal(button,bButton);assert.match(button.textContent,/Marcar/);
 }});
 if(failures)process.exitCode=1;else console.log('C01–C12: 12/12');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
