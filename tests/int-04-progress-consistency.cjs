const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = name => fs.readFileSync('js/' + name + '.js', 'utf8');
const structure = [{ id:'a', archivo:'a' }, { id:'b', archivo:'b' }];
const key = (user='A', course='iot') => `progreso_local_v2:${user}:${course}`;
const data = rows => ({ultima_leccion: rows[0]?.leccion_id || null, completadas: rows.filter(x=>x.completado).map(x=>x.leccion_id), registros: rows});
const row = (id, completed, visit='2026-01-01T00:00:00Z') => ({leccion_id:id, completado:completed, ultima_visita:visit, tiempo_lectura_seg:12, user_id:'A'});
function deferred() { let resolve; const promise = new Promise(r=>resolve=r); return {promise,resolve}; }
function setup(initial={}) {
  const values = {...initial}; let session = {role:'student',user:{id:'A'}}; let online=true, remote=[], writes=[], handler=null;
  const document={getElementById:()=>null};
  const c={console,document,localStorage:{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v)}, QuynzaAuthGuard:{isAuthorized:()=>!!session,identity:()=>session}};
  c.window=c; c.ProgresoAPI={obtenerProgreso:async()=>online?{ok:true,data:data(remote.map(x=>({...x})))}:{ok:false}, guardarProgreso:async(course,p)=>{writes.push({...p}); if(handler) return handler(p); remote=remote.filter(x=>x.leccion_id!==p.leccion_id).concat({...p,user_id:session.user.id}); return {ok:true};}};
  vm.createContext(c); vm.runInContext(code('progreso_state'),c);
  return {c,values,writes, state:c.ProgresoState, remote:r=>remote=r, online:x=>online=x, handler:f=>handler=f, change:id=>session={role:'student',user:{id}}};
}
const local = (rows, pending={}, last=null) => JSON.stringify({ultima_leccion:last,completadas:rows.filter(x=>x.completado).map(x=>x.leccion_id),registros:Object.fromEntries(rows.map(x=>[x.leccion_id,x])),pendientes:pending});
async function run() {
 let count=0, failures=0;
 async function test(id,fn){count++;try{await fn();console.log(id+' OK');}catch(e){failures++;console.error(id+' FALLO',e);}}
 await test('D01',async()=>{let e=setup({[key()]:local([row('a',true)])});e.remote([row('a',false)]);let s=await e.state.init('iot',structure);assert.equal(s.registros.a.completado,false);assert.equal(s.completadas.has('a'),false);});
 await test('D02',async()=>{let e=setup();e.remote([row('a',true)]);await e.state.init('iot',structure);e.handler(()=>({ok:false}));await e.state.toggleCompletado('iot','a');await e.state.init('iot',structure);assert.equal(e.state.getState('iot').completadas.has('a'),false);});
 await test('D03',async()=>{let e=setup();await e.state.init('iot',structure);await e.state.marcarComoCompletado('iot','a');await e.state.toggleCompletado('iot','a');const s=e.state.getState('iot');for(const [id,r] of Object.entries(s.registros))assert.equal(s.completadas.has(id),r.completado);assert.equal(e.writes.at(-1).completado,false);await e.state.marcarComoCompletado('iot','invalid');assert.equal(e.writes.length,2);});
 await test('D04',async()=>{let e=setup();e.online(false);await e.state.init('iot',structure);await e.state.marcarComoCompletado('iot','a');let saved=e.values[key()];let f=setup({[key()]:saved});f.online(false);let s=await f.state.init('iot',structure);assert.equal(s.pendientes.a,true);assert.equal(s.completadas.has('a'),true);});
 await test('D05',async()=>{let e=setup({[key()]:local([row('a',true)],{a:true})});e.remote([row('a',true)]);await e.state.init('iot',structure);await e.state.sincronizar('iot');assert.equal(e.writes.length,0);let f=setup({[key()]:local([row('a',true)],{a:true})});await f.state.init('iot',structure);assert.equal(f.writes.length,0);assert.equal((await f.state.sincronizar('iot')).ok,true);assert.equal(f.writes.length,1);assert.equal(Object.keys(f.state.getState('iot').pendientes).length,0);});
 await test('D06',async()=>{let e=setup();e.online(false);await e.state.init('iot',structure);await e.state.onLessonChange('iot','a');e.remote([row('a',true)]);e.online(true);await e.state.sincronizar('iot');assert.equal(e.state.getState('iot').registros.a.completado,true);assert.equal(e.writes.length,0);});
 await test('D07',async()=>{let e=setup({[key()]:local([row('a',false,'2026-03-01T00:00:00Z')],{},'a')});e.remote([row('b',true,'2026-02-01T00:00:00Z'),row('old',true,'2029-01-01T00:00:00Z')]);let s=await e.state.init('iot',structure);assert.equal(s.ultima_leccion,'a');assert.equal(s.registros.old.completado,true);});
 await test('D08',async()=>{let e=setup();await e.state.init('iot',structure);let d=deferred();e.handler(()=>d.promise);let first=e.state.marcarComoCompletado('iot','a');await Promise.resolve();let second=e.state.toggleCompletado('iot','a');d.resolve({ok:true});await first;assert.equal(e.state.getState('iot').pendientes.a,false);await second;let session={role:'student',user:{id:'A'}};let c={window:null,QuynzaAuthGuard:{isAuthorized:()=>true,identity:()=>session,request:async()=>({ok:true,data:{message:'Progreso guardado',data:[{user_id:'A',leccion_id:'a',completado:false}]}})}};c.window=c;vm.createContext(c);vm.runInContext(code('progreso_api'),c);assert.equal((await c.ProgresoAPI.guardarProgreso('iot',{leccion_id:'a',completado:true})).reason,'UNEXPECTED_RESPONSE');});
 await test('D09',async()=>{let e=setup();await e.state.init('iot',structure);let d=deferred();e.handler(()=>d.promise);let a=e.state.marcarComoCompletado('iot','a');await Promise.resolve();let b=e.state.toggleCompletado('iot','a');let other=e.state.marcarComoCompletado('iot','b');await Promise.resolve();assert.deepEqual(e.writes.map(x=>x.leccion_id),['a','b']);d.resolve({ok:true});await Promise.all([a,b,other]);assert.equal(e.writes.length,3);});
 await test('D10',async()=>{let historic='original';let e=setup({progreso_local_iot:historic});e.online(false);await e.state.init('iot',structure);await e.state.marcarComoCompletado('iot','a');await e.state.init('logica',structure);assert.equal(e.state.getState('logica').completadas.size,0);e.change('B');await e.state.init('iot',structure);assert.equal(e.state.getState('iot').completadas.size,0);assert.equal(e.values.progreso_local_iot,historic);e.change('A');e.online(true);await e.state.init('iot',structure);let d=deferred();e.c.ProgresoAPI.obtenerProgreso=()=>d.promise;let p=e.state.sincronizar('iot');await Promise.resolve();e.change('B');d.resolve({ok:true,data:data([])});assert.equal((await p).reason,'SESSION_ERROR');assert.equal(e.writes.length,0);assert.equal(JSON.parse(e.values[key()]).pendientes.a,true);});
 assert.equal(count,10);console.log(`D01–D10: ${count-failures}/${count}`);if(failures)process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1});
