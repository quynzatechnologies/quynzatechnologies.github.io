// Escenarios de comportamiento preparados para ejecutarse sin red ni navegador.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = file => fs.readFileSync('src/frontend/' + file, 'utf8');
const node = (id, extra = {}) => ({id, titulo:id, archivo:id + '.html', ...extra});
const fixture = () => ({metadata:{desconocida:['conservar']}, estructura:[node('inicio'), node('modulo',{enabled:false, extra:{recurso:'conservar'}, items:[node('hijo'),node('propia',{enabled:false})]})]});

function environment(responder = () => ({})) {
 class Element {
  constructor(tag = 'div') { this.tagName=tag.toUpperCase(); this.children=[]; this.handlers={}; this.dataset={}; this.style={}; this.value=''; this.textContent=''; this.hidden=false; this.disabled=false; this.isConnected=true; this.classList={toggle(){},add(){},remove(){}}; }
  append(...children) { children.forEach(child => { this.children.push(child); if (child && typeof child === 'object') child.parent=this; }); }
  appendChild(child) { this.append(child); return child; }
  replaceChildren(...children) { this.children=[]; this.textContent=''; this.append(...children); }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.handlers[type]=(this.handlers[type] || []).filter(item=>item!==fn); }
  setAttribute(key,value) { this[key]=value; }
  closest(selector) { if (selector==='[hidden]') return this.hidden ? this : this.parent?.closest?.(selector) || null; return null; }
  contains(other) { return this===other || this.children.some(child=>child.contains && child.contains(other)); }
  querySelectorAll(selector) { const tags=selector.split(',').map(s=>s.trim().toUpperCase()); return this.children.flatMap(child => child instanceof Element ? [...(tags.includes(child.tagName) ? [child] : []),...child.querySelectorAll(selector)] : []); }
  focus() { document.activeElement=this; }
  showModal() { this.open=true; }
  close() { this.open=false; }
  async fire(type, extra={}) { for (const fn of [...(this.handlers[type] || [])]) await fn({target:this,preventDefault(){},stopImmediatePropagation(){},...extra}); }
  click() { return this.fire('click'); }
 }
 const elements={}, listeners={}, calls=[], decisions=[];
 const get=id => elements[id] ||= new Element();
 const document={activeElement:null,getElementById:get,querySelector:get,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text}),addEventListener:(type,fn)=>{listeners[type]=fn;}};
 const guard={isAuthorized:()=>true,ready:async()=>({user:{username:'admin'}}),request:async(path,options={})=>{calls.push({path,options});return responder(path,options);}};
 const window={location:{hash:''},addEventListener:(type,fn)=>{listeners[type]=fn;},open(){},adminConfirm:async()=>decisions.length ? decisions.shift() : true};
 const context={window,document,QuynzaAuthGuard:guard,fetch:async()=>({ok:true}),console};
 vm.createContext(context); vm.runInContext(source('js/course_data.js'),context); context.QuynzaCourseData=window.QuynzaCourseData;
 vm.runInContext(source('admin/js/courses_admin.js'),context);
 const run=code=>vm.runInContext(code,context);
 function load(data=fixture()) { context.initial=data; run('currentCourseId="iot"; currentCourseVersion="2026-01-01T00:00:00Z"; currentJsonOriginal=initial; courseReady=true'); get('json-editor').value=JSON.stringify(data); context.renderizarBorrador(); }
 const buttons=container=>container.querySelectorAll('button');
 const button=(container,label)=>buttons(container).find(el=>el.textContent.includes(label));
 return {context,document,get,run,load,calls,decisions,button,listeners,Element};
}

test('exploración, selección y búsqueda conservan orden y expansión', async () => {
 const e=environment(); e.load();
 await e.get('curriculum-tree').querySelectorAll('button').find(el=>el.dataset.toggleId==='modulo').click();
 await e.button(e.get('curriculum-tree'),'hijo').click();
 assert.match(e.get('curriculum-detail').children[0].textContent,/hijo/);
 e.get('curriculum-search').value='propia'; e.context.renderizarBorrador();
 assert.match(e.button(e.get('curriculum-tree'),'propia').textContent,/Deshabilitado individualmente/);
 assert.deepEqual(JSON.parse(e.get('json-editor').value).estructura.map(n=>n.id),['inicio','modulo']);
 e.get('curriculum-search').value=''; e.context.renderizarBorrador();
 assert.equal(e.run('expandedCurriculum.has("modulo")'),true);
 assert.equal(e.run('selectedCurriculumId'),'hijo');
});

test('editar, agregar y reordenar preserva propiedades y disponibilidad heredada', async () => {
 const e=environment(); e.load();
 assert.match(e.button(e.get('curriculum-tree'),'hijo').textContent,/No disponible por herencia/);
 assert.match(e.button(e.get('curriculum-tree'),'propia').textContent,/Deshabilitado individualmente/);
 await e.button(e.get('curriculum-tree'),'modulo').click();
 let form=e.get('curriculum-detail').children.find(x=>x.tagName==='FORM'), inputs=form.querySelectorAll('input');
 inputs[0].value='Módulo editado'; inputs[2].checked=true; await form.fire('submit');
 let draft=JSON.parse(e.get('json-editor').value);
 assert.equal(draft.estructura[1].titulo,'Módulo editado'); assert.equal(draft.estructura[1].items[0].enabled,undefined); assert.equal(draft.estructura[1].items[1].enabled,false);
 assert.equal(draft.estructura[1].extra.recurso,'conservar'); assert.deepEqual(draft.metadata.desconocida,['conservar']);
 await e.button(e.get('curriculum-detail'),'Agregar elemento dentro').click();
 form=e.get('curriculum-detail').children.find(x=>x.tagName==='FORM'); inputs=form.querySelectorAll('input');
 inputs[0].value='nuevo'; inputs[1].value='Nuevo'; inputs[2].value='nuevo.html'; await form.fire('submit');
 await e.button(e.get('curriculum-detail'),'Subir').click(); draft=JSON.parse(e.get('json-editor').value);
 assert.deepEqual(draft.estructura[1].items.map(n=>n.id),['hijo','nuevo','propia']);
 assert.equal(e.calls.length,0);
});

test('eliminar exige confirmación y no permite eliminar inicio', async () => {
 const e=environment(); e.load(); await e.button(e.get('curriculum-tree'),'inicio').click();
 assert.equal(e.button(e.get('curriculum-detail'),'Eliminar').disabled,true);
 await e.button(e.get('curriculum-tree'),'modulo').click(); e.decisions.push(false);
 await e.button(e.get('curriculum-detail'),'Eliminar').click(); assert.equal(JSON.parse(e.get('json-editor').value).estructura.length,2);
 e.decisions.push(true); await e.button(e.get('curriculum-detail'),'Eliminar').click(); assert.equal(JSON.parse(e.get('json-editor').value).estructura.length,1);
});

test('JSON inválido conserva el texto; descarte y guardado usan el borrador y la versión', async () => {
 let saved;
 const e=environment((path,options)=>{ if(options.method==='POST') { saved=JSON.parse(options.body); return {ok:true,status:200,data:{data:[{course_id:'iot',json_data:saved.json_data,updated_at:'2026-01-02T00:00:00Z'}]}}; } return {ok:true,status:200,data:{data:[]}}; }); e.load();
 e.get('json-editor').value='{'; e.context.renderizarBorrador(); await e.context.guardarCambiosJson(); assert.equal(e.get('json-editor').value,'{');
 await e.context.revertirCambiosJson(); assert.equal(JSON.parse(e.get('json-editor').value).metadata.desconocida[0],'conservar');
 const draft=fixture(); draft.metadata.nueva=true; e.get('json-editor').value=JSON.stringify(draft); e.context.renderizarBorrador(); await e.context.guardarCambiosJson();
 assert.equal(saved.expected_updated_at,'2026-01-01T00:00:00Z'); assert.equal(saved.json_data.metadata.nueva,true);
});

test('importación se valida y conflicto conserva el borrador hasta consultar', async () => {
 const remote=fixture();
 const e=environment((path,options)=>options.method==='POST' ? {ok:false,type:'http',status:409,data:{code:'COURSE_CONFLICT'}} : {ok:true,status:200,data:{data:{course_id:'iot',json_data:remote,updated_at:'2026-01-02T00:00:00Z'}}}); e.load();
 const previous=e.get('json-editor').value;
 await e.context.handleFileUpload({target:{files:[{text:async()=>'{'}],value:'x'}}); assert.equal(e.get('json-editor').value,previous);
 const imported=fixture(); imported.metadata.desconocida.push('importado');
 await e.context.handleFileUpload({target:{files:[{text:async()=>JSON.stringify(imported)}],value:'x'}});
 await e.context.guardarCambiosJson(); assert.equal(e.run('courseReady'),false); assert.equal(e.get('course-reload-version').hidden,false);
 await e.context.seleccionarCurso('iot'); assert.equal(JSON.parse(e.get('json-editor').value).metadata.desconocida[1],'importado');
 assert.equal(e.get('server-version').hidden,false); assert.equal(e.run('currentCourseVersion'),'2026-01-02T00:00:00Z');
});

test('diálogo integrado cancela con Escape, recupera foco y rechaza confirmaciones simultáneas', async () => {
 const e=environment(), origin=e.get('origin'); origin.focus();
 vm.runInContext(source('admin/js/admin_confirm.js'),e.context);
 const pending=e.context.window.adminConfirm('¿Continuar?'); assert.equal(await e.context.window.adminConfirm('Duplicada'),false);
 await e.get('admin-confirm').fire('cancel'); assert.equal(await pending,false); assert.equal(e.document.activeElement,origin);
 const accepted=e.context.window.adminConfirm('¿Continuar?'); await e.get('admin-confirm-submit').click(); assert.equal(await accepted,true);
});
