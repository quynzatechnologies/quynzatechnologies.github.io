// Escenarios locales; no usa navegador ni servicios externos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const fixture = require('../devtools/preview/fixtures/mock-curriculum.cjs');
const { createMockAdmin } = require('../devtools/preview/fixtures/mock-admin.cjs');
const root = 'src/frontend/';
const source = path => fs.readFileSync(root + path, 'utf8');
const node = (id, extra = {}) => ({id, titulo:id, archivo:id + '.html', ...extra});
const tree = () => ({ metadata: { preservada: true }, estructura: [node('inicio'), node('modulo', {enabled:false, items:[node('hijo', {enabled:true}), node('propia', {enabled:false})]})] });
function environment(remote) {
 const identity = {role:'student',user:{id:'u'}};
 const guard = {isAuthorized:()=>true,identity:()=>identity,hasCourseAccess:()=>true,request:async()=>remote};
 const window = {QuynzaAuthGuard:guard};
 const storage = {setItem(){},getItem(){ return JSON.stringify(tree()); }};
 const context = {window,sessionStorage:storage};
 vm.runInNewContext(source('js/course_data.js'), context);
 vm.runInNewContext(source('js/academico/progress-view.js'), {window,document:{}});
 vm.runInNewContext(source('js/academico/dashboard.js'), {window,document:{}});
 return window;
}
test('compatibilidad y tipos de enabled', () => {
 const api = environment(null).QuynzaCourseData, data = tree();
 assert.equal(api.valid(data), true); assert.equal(fixture.valid(data), true);
 for (const invalid of [null, 0, 'false', {}, []]) { data.estructura[1].enabled = invalid; assert.equal(api.valid(data), false); assert.equal(fixture.valid(data), false); }
 delete data.estructura[1].enabled; assert.equal(api.valid(data), true);
});
test('herencia conserva atributos y estados propios al rehabilitar', () => {
 const data = tree(), api = environment(null).QuynzaCourseData;
 const available = api.available(data);
 assert.equal(available.estructura.length, 1);
 assert.equal(data.estructura[1].items[0].enabled, true);
 data.estructura[1].enabled = true;
 const restored = api.available(data);
 assert.equal(restored.estructura[1].items[0].id, 'hijo');
 assert.equal(restored.estructura[1].items.length, 1);
 assert.deepEqual(restored.metadata, {preservada:true});
 assert.equal(fixture.availability(data, 'propia'), 'disabled');
});
test('el progreso ignora historial deshabilitado y vuelve a contarlo al habilitar', () => {
 const w = environment(null), data = tree(), done = new Set(['inicio', 'hijo', 'propia']);
 const summarize = () => JSON.parse(JSON.stringify(w.QuynzaAcademicProgress.summarize(data.estructura, done)));
 assert.deepEqual(summarize(), {completed:1,total:1,percent:100});
 data.estructura[1].enabled = true;
 assert.deepEqual(summarize(), {completed:2,total:3,percent:67});
});
test('sin respuesta autoritativa no se utiliza caché ni copia estática', async () => {
 const w = environment({ok:false,type:'network'});
 const result = await w.QuynzaCourseData.load('iot', '/static.json');
 assert.equal(result.ok, false);
});
test('la consulta académica válida entrega el currículo completo para filtrado', async () => {
 const data = tree(), w = environment({ok:true,status:200,data:{data:{course_id:'iot',json_data:data}}});
 const result = await w.QuynzaCourseData.load('iot', '/static.json');
 assert.equal(result.source, 'backend'); assert.equal(result.data.estructura.length, 2);
});
test('la respuesta tardía se descarta si cambia la identidad', async () => {
 let resolve, identity = {role:'student',user:{id:'u'}};
 const request = new Promise(done => { resolve = done; });
 const window = {QuynzaAuthGuard:{isAuthorized:()=>true,identity:()=>identity,hasCourseAccess:()=>true,request:()=>request}};
 vm.runInNewContext(source('js/course_data.js'), {window});
 const pending = window.QuynzaCourseData.load('iot', '/static.json');
 identity = {role:'student',user:{id:'other'}};
 resolve({ok:true,status:200,data:{data:{course_id:'iot',json_data:tree()}}});
 assert.equal((await pending).ok, false);
});
test('dashboard excluye finalizaciones históricas deshabilitadas', () => {
 const w = environment(null), data = tree();
 const row = id => ({user_id:'u',leccion_id:id,completado:true});
 const summary = w.QuynzaAcademicDashboard.summarize(data, {registros:[row('inicio'),row('hijo')],completadas:['inicio','hijo'],ultima_leccion:'hijo'}, 'u');
 assert.equal(summary.total,1); assert.equal(summary.completed,1); assert.equal(summary.percent,100);
 data.estructura[0].enabled = false;
 assert.equal(w.QuynzaAcademicDashboard.summarize(data, {registros:[],completadas:[],ultima_leccion:null}, 'u').percent, null);
});
test('simulador administrativo aísla sesión, validación, guardado y conflictos', () => {
 const structures = {iot:tree()}, admin = createMockAdmin(structures);
 const url = path => new URL('https://local.test/api/admin/' + path);
 assert.equal(admin.handle(url('courses?action=get&course_id=iot'),'GET').status,401);
 assert.equal(admin.handle(url('login'),'POST',{username:'admin-demo',password:'admin-local'}).status,200);
 const initial = admin.handle(url('courses?action=get&course_id=iot'),'GET').data.data;
 const invalid = tree(); invalid.estructura[0].enabled = 'false';
 assert.equal(admin.handle(url('courses'),'POST',{action:'save',course_id:'iot',json_data:invalid,expected_updated_at:initial.updated_at}).status,400);
 const edited = tree(); edited.estructura[1].enabled = true;
 assert.equal(admin.handle(url('courses'),'POST',{action:'save',course_id:'iot',json_data:edited,expected_updated_at:initial.updated_at}).status,200);
 assert.equal(structures.iot.estructura[1].enabled,true);
 assert.equal(admin.handle(url('courses'),'POST',{action:'save',course_id:'iot',json_data:tree(),expected_updated_at:initial.updated_at}).status,409);
});
test('controles explícitos y las tres aulas usan el currículo disponible', () => {
 const html = source('admin/courses_admin.html'), admin = source('admin/js/courses_admin.js');
 for (const id of ['course-back','curriculum-tree','json-editor','btn-guardar-json','btn-revertir-json','draft-status']) assert.ok(html.includes(`id="${id}"`));
 for (const expected of ['beforeunload','renderizarBorrador','expected_updated_at','uncertainCourses']) assert.ok(admin.includes(expected));
 for (const id of ['iot','logica','micropython']) assert.ok(source(`js/loader_${id}.js`).includes('QuynzaCourseData.available(result.data)'));
});

// DOM reducido para ejecutar el controlador administrativo real y sus eventos.
function adminEditor(responder) {
 class Element {
  constructor(tag='div') { this.tagName=tag.toUpperCase(); this.children=[]; this.dataset={}; this.style={}; this.value=''; this.textContent=''; this.handlers={}; this.classList={add(){},remove(){},toggle(){}}; }
  appendChild(child) { this.children.push(child); return child; }
  append(...children) { children.forEach(child => this.appendChild(child)); }
  replaceChildren(...children) { this.children=children; this.textContent=''; }
  addEventListener(name, handler) { this.handlers[name]=handler; }
  setAttribute() {} focus() {} closest() { return null; }
  querySelectorAll(selector) { const tags=selector.split(',').map(tag=>tag.trim().toUpperCase()); return this.children.flatMap(child => [...(tags.includes(child.tagName) ? [child] : []), ...(child.querySelectorAll ? child.querySelectorAll(selector) : [])]); }
 }
 const elements={}, calls=[], alerts=[], handlers={}; let allow=true;
 const get=id => elements[id] ||= new Element();
 const guard={isAuthorized:()=>true,ready:async()=>({user:{username:'admin'}}),request:async(path,options={})=>{calls.push({path,options});return responder(path,options);}};
 const window={location:{hash:''},QuynzaAuthGuard:guard,adminConfirm:async()=>allow,addEventListener:(name,fn)=>{handlers[name]=fn;},open(){}};
 const document={getElementById:get,querySelector:get,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text}),addEventListener:(name,fn)=>{handlers[name]=fn;}};
 const context={window,document,QuynzaAuthGuard:guard,confirm:()=>allow,alert:message=>alerts.push(message),fetch:async()=>({ok:true}),console};
 vm.createContext(context);
 vm.runInContext(source('js/course_data.js'),context); context.QuynzaCourseData=window.QuynzaCourseData;
 vm.runInContext(source('admin/js/courses_admin.js'),context);
 return {context,get,calls,alerts,handlers,allow:value=>{allow=value;},run:code=>vm.runInContext(code,context)};
}
const version1='2026-01-01T00:00:00Z', version2='2026-01-02T00:00:00Z';
const courseRow=(data=tree(),version=version1)=>({course_id:'iot',json_data:data,updated_at:version});
const adminResponse=data=>({ok:true,status:200,data:{data}});
function selectNode(e,id) { e.get('curriculum-tree').querySelectorAll('button').find(button=>button.dataset.nodeId===id).handlers.click(); }
function setEnabled(e,id,value) {
 selectNode(e,id);
 const form=e.get('curriculum-detail').querySelectorAll('form')[0];
 const checkbox=form.querySelectorAll('input').find(input=>input.type==='checkbox');
 const previous=checkbox.checked; checkbox.checked=value; form.handlers.submit({preventDefault(){}}); return previous;
}

test('JSON, editor visual, archivo y descarte comparten un borrador sin escritura implícita', async () => {
 const e=adminEditor((path,options)=>options.method==='POST' ? adminResponse([courseRow(JSON.parse(options.body).json_data,version2)]) : adminResponse(path.includes('list')?[]:courseRow()));
 await e.handlers.DOMContentLoaded();
 await e.context.seleccionarCurso('iot');
 assert.equal(setEnabled(e,'modulo',true),false);
 assert.equal(JSON.parse(e.get('json-editor').value).estructura[1].enabled,true);
 assert.match(e.get('availability-summary').textContent,/4 elementos · 3 disponibles · 1 no disponibles/);
 const manual=JSON.parse(e.get('json-editor').value); manual.estructura[1].items[0].enabled=false;
 e.get('json-editor').value=JSON.stringify(manual); e.context.renderizarBorrador();
 selectNode(e,'hijo'); assert.equal(e.get('curriculum-detail').querySelectorAll('input').find(input=>input.type==='checkbox').checked,false);
 assert.match(e.get('availability-summary').textContent,/4 elementos · 2 disponibles · 2 no disponibles/);
 const leaving={prevented:false,preventDefault(){this.prevented=true;}}; e.handlers.beforeunload(leaving);
 assert.equal(leaving.prevented,true);
 assert.equal(e.calls.filter(call=>call.options.method==='POST').length,0);
 e.allow(false); await e.context.seleccionarCurso('logica'); assert.equal(e.run('currentCourseId'),'iot');
 assert.equal(JSON.parse(e.get('json-editor').value).estructura[1].enabled,true);
 e.allow(true); await e.context.revertirCambiosJson();
 assert.equal(JSON.parse(e.get('json-editor').value).estructura[1].enabled,false);
 const imported=tree(); imported.metadata.preservada='archivo';
 await e.context.handleFileUpload({target:{files:[{text:async()=>JSON.stringify(imported)}],value:'archivo'}});
 assert.equal(e.run('currentJsonOriginal.metadata.preservada'),true);
 assert.equal(JSON.parse(e.get('json-editor').value).metadata.preservada,'archivo');
 assert.equal(e.calls.filter(call=>call.options.method==='POST').length,0);
 await e.context.guardarCambiosJson();
 const body=JSON.parse(e.calls.find(call=>call.options.method==='POST').options.body);
 assert.equal(body.expected_updated_at,version1); assert.equal(body.json_data.metadata.preservada,'archivo');
 assert.equal(e.run('currentCourseVersion'),version2); assert.equal(e.run('borradorPendiente()'),false);
});

test('volver al listado protege el borrador y conserva la disponibilidad individual', async () => {
 const e=adminEditor(path=>adminResponse(path.includes('list')?[]:courseRow()));
 await e.handlers.DOMContentLoaded(); await e.context.seleccionarCurso('iot');
 assert.equal(e.get('courses-list-view').hidden,true); assert.equal(e.get('course-editor-view').hidden,false);
 setEnabled(e,'modulo',true);
 const draft=JSON.parse(e.get('json-editor').value); assert.equal(draft.estructura[1].items[0].enabled,true); assert.equal(draft.estructura[1].items[1].enabled,false);
 e.allow(false); await e.get('course-back').handlers.click(); assert.equal(e.get('course-editor-view').hidden,false);
 e.allow(true); await e.get('course-back').handlers.click(); assert.equal(e.get('courses-list-view').hidden,false); assert.equal(e.get('course-editor-view').hidden,true);
 assert.equal(e.calls.filter(call=>call.options.method==='POST').length,0);
});

test('rechazo de guardado conserva el JSON y permite corregirlo', async () => {
 const e=adminEditor((path,options)=>options.method==='POST' ? {ok:false,type:'http',status:400} : adminResponse(path.includes('list')?[]:courseRow()));
 await e.context.seleccionarCurso('iot');
 const draft=tree(); draft.metadata.preservada='pendiente'; e.get('json-editor').value=JSON.stringify(draft);
 await e.context.guardarCambiosJson();
 assert.equal(e.run('courseReady'),true); assert.equal(e.run('currentCourseVersion'),version1);
 assert.equal(JSON.parse(e.get('json-editor').value).metadata.preservada,'pendiente');
 assert.equal(e.run('borradorPendiente()'),true);
});

test('conflicto y fallo incierto conservan el borrador y requieren consultar la versión', async () => {
 for (const failure of [{ok:false,type:'http',status:409,data:{code:'COURSE_CONFLICT'}},{ok:false,type:'network'}]) {
  let current=courseRow(), failed=false;
  const e=adminEditor((path,options)=>{
   if(options.method==='POST') { if(!failed) {failed=true;return failure;} return adminResponse([courseRow(JSON.parse(options.body).json_data,'2026-01-03T00:00:00Z')]); }
   return adminResponse(path.includes('list')?[]:current);
  });
  await e.context.seleccionarCurso('iot');
  const draft=tree(); draft.metadata.preservada='pendiente'; e.get('json-editor').value=JSON.stringify(draft);
  await e.context.guardarCambiosJson();
  assert.equal(e.run('courseReady'),false); assert.equal(e.run('uncertainCourses.has("iot")'),true);
  assert.equal(JSON.parse(e.get('json-editor').value).metadata.preservada,'pendiente');
  await e.context.guardarCambiosJson(); assert.equal(e.calls.filter(call=>call.options.method==='POST').length,1);
  current=courseRow(tree(),version2); await e.context.seleccionarCurso('iot');
  assert.equal(JSON.parse(e.get('json-editor').value).metadata.preservada,'pendiente');
  assert.equal(e.get('server-version').hidden,false);
  e.allow(false); await e.context.guardarCambiosJson(); assert.equal(e.calls.filter(call=>call.options.method==='POST').length,1);
  e.allow(true); await e.context.guardarCambiosJson();
  const writes=e.calls.filter(call=>call.options.method==='POST');
  assert.equal(JSON.parse(writes[1].options.body).expected_updated_at,version2);
  assert.equal(e.run('borradorPendiente()'),false);
 }
});

function navigation(course, data) {
 const buttons = {
  'btn-prev': {style:{}, dataset:{}},
  'btn-next': {style:{}, dataset:{}}
 };
 const context = {document:{addEventListener(){}, getElementById:id => buttons[id]}, console};
 context.window = context;
 vm.createContext(context);
 vm.runInContext(source('js/course_data.js'), context);
 vm.runInContext(source(`js/loader_${course}.js`), context);
 context.curriculum = data;
 vm.runInContext('COURSE_DATA = QuynzaCourseData.available(curriculum); buildMappings(); loadLesson = id => { selected = id; };', context);
 return {context, buttons, update(id) { context.lesson = id; vm.runInContext('updatePrevNext(lesson)', context); }};
}

test('páginas especiales conservan anterior y ocultan siguiente según disponibilidad', () => {
 for (const [course, specialIds] of [
  ['iot', ['recopilacion_ejercicios']],
  ['micropython', ['recopilacion_ejercicios']],
  ['logica', ['recopilacion_ejercicios', 'glosario']]
 ]) for (const special of specialIds) {
  for (const excluded of [true, false]) {
   const data = {estructura:[node('inicio'), node('primera'), node(special, {excluirOrden:excluded}), node('ultima')]};
   const e = navigation(course, data), prev = e.buttons['btn-prev'], next = e.buttons['btn-next'];
   e.update('primera');
   assert.equal(next.style.visibility, 'visible');
   e.update(special);
   assert.equal(prev.style.visibility, 'visible', `${course}: ${special}`);
   assert.equal(prev.dataset.lesson, 'inicio');
   prev.onclick(); assert.equal(e.context.selected, 'inicio');
   assert.equal(next.style.visibility, 'hidden'); assert.equal(next.onclick, null);
   assert.equal(next.dataset.lesson, undefined);

   data.estructura[0].enabled = false;
   const withoutStart = navigation(course, data), fallback = withoutStart.buttons['btn-prev'];
   withoutStart.update(special);
   assert.equal(fallback.style.visibility, 'visible');
   assert.equal(fallback.dataset.lesson, 'primera');
   fallback.onclick(); assert.equal(withoutStart.context.selected, 'primera');
   assert.equal(withoutStart.buttons['btn-next'].style.visibility, 'hidden');
  }

  const alone = navigation(course, {estructura:[node('inicio', {enabled:false}), node(special, {excluirOrden:true}), node('oculta', {enabled:false})]});
  alone.update(special);
  for (const button of Object.values(alone.buttons)) {
   assert.equal(button.style.visibility, 'hidden'); assert.equal(button.onclick, null);
   assert.equal(button.dataset.lesson, undefined);
  }
  const excludedFallback = navigation(course, {estructura:[node('inicio', {enabled:false}), node(special, {excluirOrden:true}), node('alternativa', {excluirOrden:true})]});
  excludedFallback.update(special);
  assert.equal(excludedFallback.buttons['btn-prev'].dataset.lesson, 'alternativa');
  excludedFallback.buttons['btn-prev'].onclick();
  assert.equal(excludedFallback.context.selected, 'alternativa');
  const first = navigation(course, {estructura:[node('inicio', {enabled:false}), node(special), node('alternativa')]});
  first.update(special);
  assert.equal(first.buttons['btn-prev'].dataset.lesson, 'alternativa');
  const inherited = navigation(course, {estructura:[node('inicio'), node('modulo', {enabled:false, items:[node(special, {enabled:true})]})]});
  inherited.update(special);
  for (const button of Object.values(inherited.buttons)) {
   assert.equal(button.style.visibility, 'hidden'); assert.equal(button.onclick, null);
  }
  const disabled = navigation(course, {estructura:[node('inicio'), node(special, {enabled:false}), node('ultima')]});
  disabled.update(special);
  for (const button of Object.values(disabled.buttons)) {
   assert.equal(button.style.visibility, 'hidden'); assert.equal(button.onclick, null);
  }
 }
});
