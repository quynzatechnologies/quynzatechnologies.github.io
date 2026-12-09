const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = f => fs.readFileSync('src/frontend/js/' + f + '.js', 'utf8');
const structure = { estructura: [{ id: 'inicio', titulo: 'Inicio', archivo: 'inicio.html' }] };
const empty = { ultima_leccion: null, completadas: [], registros: [] };
const key = (id, course) => `progreso_local_v2:${encodeURIComponent(id)}:${encodeURIComponent(course)}`;
function storage(initial = {}) { const values = { ...initial }; return { values, getItem: k => values[k] ?? null, setItem: (k,v) => { values[k] = String(v); } }; }
function setup(opts = {}) {
  let session = opts.noSession ? null : { role: 'student', courseIds: ['iot','logica','micropython'], user: { id: 'A:01', username: 'alice' }, generation: '1' };
  let calls = [], staticCalls = 0;
  const localStorage = opts.local || storage(), sessionStorage = opts.session || storage();
  const elements = {}, container = { insertBefore(el) { elements[el.id] = el; } };
  const document = { getElementById(id) { return id === 'content-curso' ? container : elements[id] || null; }, createElement() { return { setAttribute() {} }; } };
  const guard = { isAuthorized: () => !!session, hasCourseAccess: id => !!session && session.courseIds.includes(id), identity: () => session, async request(path, options) {
    calls.push({ path, options });
    if (opts.request) return opts.request(path, options);
    if (path.includes('academic-get')) return { ok: true, status: 200, data: { data: { course_id: 'iot', json_data: structure } } };
    if (options.method === 'GET') return { ok: true, data: empty };
    const body = JSON.parse(options.body);
    // El backend confirma una fila completa; una visita nueva comienza sin completar.
    return { ok: true, data: { message: 'Progreso guardado', data: [{ user_id: body.user_id, leccion_id: body.leccion_id, completado: body.completado ?? false, fecha_completado: null, ultima_visita: body.ultima_visita, tiempo_lectura_seg: body.tiempo_lectura_seg }] } };
  } };
  const context = { console, setTimeout, clearTimeout, AbortController, localStorage, sessionStorage, document, QuynzaAuthGuard: guard,
    fetch: async () => { staticCalls++; return { ok: true, json: async () => structure }; } };
  context.window = context; vm.createContext(context);
  for (const f of ['course_data', 'progreso_api', 'progreso_state']) vm.runInContext(source(f), context);
  return { context, localStorage, sessionStorage, calls, elements, staticCalls: () => staticCalls,
    change(id, generation = '2') { session = id === null ? null : { role: 'student', courseIds: ['iot','logica','micropython'], user: { id, username: id }, generation }; } };
}
const run = async () => {
  let count = 0;
  async function test(id, fn) { await fn(); count++; console.log(id + ' OK'); }
  await test('A01', async () => { const e=setup(); const r=await e.context.QuynzaCourseData.load('iot','/local'); assert.equal(r.source,'backend'); assert.match(e.calls[0].path,/action=academic-get&course_id=iot/); });
  await test('A02', async () => { const e=setup({noSession:true,session:storage({course_json_iot:JSON.stringify(structure)})}); assert.equal((await e.context.QuynzaCourseData.load('iot','/local')).ok,false); assert.equal(e.calls.length,0); assert.equal(e.staticCalls(),0); });
  await test('A03', async () => { for (const status of [401,403]) { const e=setup({request:async()=>({ok:false,type:'http',status})}); assert.equal((await e.context.QuynzaCourseData.load('iot','/local')).ok,false); assert.equal(e.staticCalls(),0); } let resolve; const e=setup({request:()=>new Promise(r=>resolve=r)}); const pending=e.context.QuynzaCourseData.load('iot','/local'); e.change(null); resolve({ok:false,type:'network'}); assert.equal((await pending).ok,false); assert.equal(e.staticCalls(),0); });
  await test('A04', async () => { const e=setup({request:async()=>({ok:false,type:'network'})}); const r=await e.context.QuynzaCourseData.load('iot','/local'); assert.equal(r.ok,false); assert.equal(r.source,null); assert.equal(r.availability,'unknown'); assert.equal(e.staticCalls(),0); });
  await test('A05', async () => { const e=setup(); const api=e.context.ProgresoAPI; assert.equal(api.getUserId(),'A:01'); assert.equal((await api.obtenerProgreso('iot')).ok,true); assert.equal((await api.guardarProgreso('iot',{user_id:'B',leccion_id:'inicio'})).ok,true); assert.match(e.calls[0].path,/user_id=A%3A01/); assert.equal(JSON.parse(e.calls[1].options.body).user_id,'A:01'); assert.equal(e.calls[1].options.timeout,5000); });
  await test('A06', async () => { const e=setup({noSession:true,local:storage({'logueado-iot':'true',iot_user_id:'old',iot_username:'alice'})}); assert.equal(e.context.ProgresoAPI.isLoggedIn('iot'),false); assert.equal((await e.context.ProgresoAPI.obtenerProgreso('iot')).ok,false); assert.equal(e.calls.length,0); });
  await test('A07', async () => { const e=setup(); const st=e.context.ProgresoState; await st.init('iot',structure.estructura); await st.marcarComoCompletado('iot','inicio'); e.change('B'); await st.init('iot',structure.estructura); assert.equal(st.getState('iot').completadas.size,0); await st.onLessonChange('iot','inicio'); assert.ok(JSON.parse(e.localStorage.values[key('A:01','iot')]).completadas.includes('inicio')); assert.equal(JSON.parse(e.localStorage.values[key('B','iot')]).completadas.length,0); });
  await test('A08', async () => { const e=setup(); for(const c of ['iot','logica','micropython']) { await e.context.ProgresoState.init(c,[{id:c,archivo:'inicio.html'}]); await e.context.ProgresoState.onLessonChange(c,c); } for(const c of ['iot','logica','micropython']) assert.equal(JSON.parse(e.localStorage.values[key('A:01',c)]).ultima_leccion,c); });
  await test('A09', async () => { const old=JSON.stringify({ultima_leccion:'old',completadas:['old'],registros:{}}); const e=setup({local:storage({progreso_local_iot:old})}); const s=await e.context.ProgresoState.init('iot',structure.estructura); assert.equal(s.completadas.size,0); assert.equal(e.localStorage.values.progreso_local_iot,old); });
  await test('A10', async () => { const e=setup(); const st=e.context.ProgresoState; await st.init('iot',structure.estructura); e.change('B'); assert.equal(st.getState('iot'),null); const n=e.calls.length; await st.onLessonChange('iot','inicio'); assert.equal(e.calls.length,n); let resolve; const late=setup({request:()=>new Promise(r=>resolve=r)}); const p=late.context.ProgresoState.init('iot',structure.estructura); late.change('B'); resolve({ok:true,data:empty}); assert.equal(await p,null); assert.equal(late.context.ProgresoState.getState('iot'),null); assert.equal(Object.keys(late.localStorage.values).length,0); });
  await test('A11', async () => { const row={user_id:'A:01',leccion_id:'inicio',completado:true,fecha_completado:null,ultima_visita:null,tiempo_lectura_seg:42}; const e=setup({request:async(p,o)=>o.method==='GET'?{ok:true,data:{ultima_leccion:'inicio',completadas:['inicio'],registros:[row]}}:{ok:true,data:{message:'Progreso guardado',data:[row]}}}); const st=await e.context.ProgresoState.init('iot',structure.estructura); assert.equal(st.registros.inicio.tiempo_lectura_seg,42); await e.context.ProgresoState.onLessonChange('iot','inicio'); assert.equal(st.registros.inicio.completado,true); assert.equal(st.registros.inicio.tiempo_lectura_seg,42); });
  await test('A12', async () => { const e=setup({request:async(p,o)=>o.method==='GET'?{ok:true,data:empty}:{ok:true,data:{message:'Progreso guardado',data:[{user_id:'B',leccion_id:'inicio'}]}}}); await e.context.ProgresoState.init('iot',structure.estructura); const r=await e.context.ProgresoState.marcarComoCompletado('iot','inicio'); assert.equal(r.reason,'UNEXPECTED_RESPONSE'); assert.ok(e.elements['progreso-aviso']); assert.ok(JSON.parse(e.localStorage.values[key('A:01','iot')]).completadas.includes('inicio')); });
  assert.equal(count,12); console.log('A01–A12: 12/12');
};
run().catch(e => { console.error(e); process.exitCode=1; });
