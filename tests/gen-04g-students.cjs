const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const {createMockApi}=require('../devtools/preview/fixtures/mock-api.cjs');
const {scenarios}=require('../devtools/preview/fixtures/mock-scenarios.cjs');
const endpoint=s=>new URL('https://api.quynza.co/api/'+s);

test('simulador protege, filtra y conserva la cuenta y sus derechos tras revocar',()=>{
 const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend'));
 const call=(url,method='GET',body)=>api.handle(endpoint(url),method,body);
 assert.equal(call('admin/stats?view=students-v1&action=list').status,401);
 call('admin/login','POST',{username:'admin-demo',password:'admin-local'});
 const listing=call('admin/stats?view=students-v1&action=list&page=1&limit=10').data.data;
 assert.equal(listing.totals.registered,6); assert.equal(listing.totals.disabled,1);
 assert.equal(call('admin/stats?view=students-v1&action=list&status=disabled').data.data.total,1);
 assert.equal(call('admin/stats?view=students-v1&action=list&search=sin-cursos').data.data.total,1);
 const id='9007199254740993';
 const before=call('admin/stats?view=students-v1&action=profile&id='+id).data.data;
 assert.equal(call('login','POST',{username:'estudiante-demo',password:'demo-local'}).status,200);
 const disabled=call('admin/stats?view=students-v1','POST',{id,enabled:false,version:before.version});
 assert.equal(disabled.status,200); assert.equal(call('login?action=session').status,401);
 assert.equal(call('login','POST',{username:'estudiante-demo',password:'demo-local'}).status,401);
 assert.equal(call('register?action=activate','POST',{code:'QZDEMB2345'}).status,401);
 assert.equal(call('admin/stats?view=students-v1','POST',{id,enabled:true,version:before.version}).status,409);
 assert.equal(call('admin/stats?view=students-v1','POST',{id,enabled:true,version:disabled.data.data.version}).status,200);
 assert.equal(call('login?action=session').status,401);
 const after=call('admin/stats?view=students-v1&action=profile&id='+id).data.data;
 assert.deepEqual(after.courses,before.courses);
 assert.equal(call('login','POST',{username:'estudiante-demo',password:'demo-local'}).status,200);
});

test('validador de presentación diferencia cero y no evaluable',()=>{
 const source=fs.readFileSync('src/frontend/admin/js/students_admin.js','utf8');
 const window={},document={addEventListener(){}};
 vm.runInNewContext(source,{window,document,Intl,Date,Number,Object,Array,String,URLSearchParams});
 const course={course_id:'iot',course_status:'active',enabled_lessons:1,completed_lessons:0,progress:0,enrollment_state:'not_started',last_activity:null};
 const student={id:'9007199254740993',username:'alumno',registered_at:'2026-01-01T00:00:00Z',enabled:true,version:'0',courses:[course],average_progress:0,last_activity:null};
 assert.equal(window.QuynzaStudents.validStudent(student),true);
 assert.equal(window.QuynzaStudents.validStudent({...student,courses:[{...course,enrollment_state:'not_evaluable',completed_lessons:null,progress:null}]}),true);
 assert.equal(window.QuynzaStudents.validStudent({...student,courses:[{...course,enrollment_state:'not_evaluable'}]}),false);
});

test('una respuesta antigua no reemplaza una consulta posterior',async()=>{
 class Element { constructor(){this.children=[];this.value='';this.hidden=false;this.textContent='';this.events={};} append(...items){this.children.push(...items);} appendChild(item){this.children.push(item);return item;} replaceChildren(...items){this.children=[...items];} addEventListener(name,fn){this.events[name]=fn;} }
 const names=['students-status','students-list','student-profile','students-filters','students-search','students-course','students-account','students-totals','students-rows','students-empty','students-page','students-prev','students-next','student-back','student-change','student-confirm-dialog','student-confirm-title','student-confirm-description','student-confirm-cancel','student-confirm-submit'];
 const els=Object.fromEntries(names.map(name=>[name,new Element()])), document={getElementById:name=>els[name],createElement:()=>new Element(),addEventListener(){}};
 const identity={expiresAt:'2099-01-01T00:00:00Z'},pending=[],window={addEventListener(){}};
 const guard={identity:()=>identity,isAuthorized:()=>true,request:path=>path.startsWith('/admin/courses') ? Promise.resolve({ok:false}) : new Promise(resolve=>pending.push({path,resolve}))};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/students_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,URLSearchParams,setTimeout(){return 1;},clearTimeout(){}});
 const controller=window.QuynzaStudents.create(guard), old=controller.list(), fresh=controller.list();
 const response=registered=>({ok:true,status:200,data:{data:{totals:{registered,enabled:registered,disabled:0},total:0,page:1,limit:20,items:[],course_ids:[],consistency:'separate_reads_not_snapshot'}}});
 pending[1].resolve(response(2)); await fresh; pending[0].resolve(response(9)); await old;
 assert.equal(els['students-totals'].children[0].children[1].textContent,'2');
});

// DOM mínimo para ejercitar los listeners reales del controlador, sin navegador.
function controllerHarness(request) {
 const names=['students-status','students-list','student-profile','students-filters','students-search','students-course','students-account','students-totals','students-rows','students-empty','students-page','students-prev','students-next','student-back','student-change','student-name','student-info','student-courses','student-no-courses','student-confirm-dialog','student-confirm-title','student-confirm-description','student-confirm-cancel','student-confirm-submit'];
 let focused=null;
 class Element {
  constructor(){this.children=[];this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.events={};this.style={};this.open=false;}
  append(...items){this.children.push(...items);} appendChild(item){this.children.push(item);return item;} replaceChildren(...items){this.children=[...items];}
  addEventListener(name,fn){this.events[name]=fn;} setAttribute(){} focus(){focused=this;} showModal(){this.open=true;} close(){this.open=false;this.events.close?.();}
  click(){if(!this.disabled)return this.events.click?.({preventDefault(){}});}
 }
 const els=Object.fromEntries(names.map(name=>[name,new Element()]));
 const document={getElementById:name=>els[name],createElement:()=>new Element(),addEventListener(){}};
 const listeners={},window={addEventListener:(name,fn)=>{listeners[name]=fn;}};
 let authorized=true; const identity={expiresAt:'2099-01-01T00:00:00Z'};
 const guard={identity:()=>authorized?identity:null,isAuthorized:()=>authorized,request};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/students_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,Map,Promise,URLSearchParams,setTimeout(){return 1;},clearTimeout(){}});
 return {els,controller:window.QuynzaStudents.create(guard),focused:()=>focused,retire(){authorized=false;listeners.pagehide();}};
}
function fakeApi() {
 const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend'));
 api.handle(endpoint('admin/login'),'POST',{username:'admin-demo',password:'admin-local'});
 return (url,options={})=>{
  const result=api.handle(endpoint(url.replace(/^\//,'')),options.method||'GET',options.body?JSON.parse(options.body):undefined);
  return {ok:result.status>=200&&result.status<300,status:result.status,data:result.data};
 };
}
function profileButton(h,index=0){return h.els['students-rows'].children[index].children[6].children[0];}
function textTree(el){return [el.textContent,...el.children.map(textTree)].join(' ');}

test('controlador confirma, cancela y conserva derechos y progreso al cambiar el estado',async()=>{
 const api=fakeApi(),calls=[]; let release;
 const h=controllerHarness((url,options)=>{calls.push({url,options}); if(options?.method==='POST')return new Promise(resolve=>{release=()=>resolve(api(url,options));}); return Promise.resolve(api(url,options));});
 await h.controller.list();
 const id='9007199254740993',before=api('/admin/stats?view=students-v1&action=profile&id='+id).data.data;
 await profileButton(h).click(); const e=h.els;
 e['student-change'].click(); assert.equal(e['student-confirm-dialog'].open,true); assert.match(e['student-confirm-title'].textContent,/estudiante-demo/); assert.match(e['student-confirm-description'].textContent,/derechos y progreso/); assert.equal(h.focused(),e['student-confirm-cancel']);
 e['student-confirm-cancel'].click(); assert.equal(e['student-confirm-dialog'].open,false); assert.equal(h.focused(),e['student-change']); assert.equal(calls.filter(c=>c.options?.method==='POST').length,0);
 e['student-change'].click(); const first=e['student-confirm-submit'].click(); e['student-confirm-submit'].click(); e['student-change'].click();
 assert.equal(calls.filter(c=>c.options?.method==='POST').length,1); assert.equal(e['student-back'].disabled,true);
 release(); await first; assert.match(textTree(e['student-info']),/Deshabilitada/); assert.equal(e['student-change'].textContent,'Rehabilitar cuenta'); assert.equal(h.focused(),e['student-change']);
 await e['student-back'].click(); assert.match(textTree(e['students-rows'].children[0]),/Deshabilitada/); assert.equal(e['students-totals'].children[2].children[1].textContent,'2'); await profileButton(h).click();
 e['student-change'].click(); assert.match(e['student-confirm-description'].textContent,/sesiones revocadas/); const second=e['student-confirm-submit'].click(); release(); await second;
 assert.match(textTree(e['student-info']),/Habilitada/); assert.equal(e['student-change'].textContent,'Deshabilitar cuenta');
 const after=api('/admin/stats?view=students-v1&action=profile&id='+id).data.data; assert.deepEqual(after.courses,before.courses); assert.equal(after.average_progress,before.average_progress);
 await e['student-back'].click(); assert.match(textTree(e['students-totals']),/Habilitados/); assert.match(textTree(e['students-rows'].children[0]),/Habilitada/);
});

test('controlador recarga ante conflicto, error o resultado incierto sin inventar el estado',async()=>{
 for(const response of [{ok:false,status:409},{ok:false,status:500},{ok:false,type:'timeout'},{ok:true,status:200,data:{data:{id:'incorrecto',enabled:false,version:'1'}}}]) {
  const api=fakeApi(),calls=[]; const h=controllerHarness((url,options)=>{calls.push({url,options}); return Promise.resolve(options?.method==='POST'?response:api(url,options));});
  await h.controller.list(); await profileButton(h).click(); h.els['student-change'].click(); await h.els['student-confirm-submit'].click();
  assert.match(h.els['students-status'].textContent,response.status===409?/cuenta cambió/:/No se confirmó/); assert.match(textTree(h.els['student-info']),/Habilitada/); assert.equal(h.els['student-change'].textContent,'Deshabilitar cuenta');
  assert.equal(calls.filter(c=>c.url.includes('action=profile')).length,2);
 }
});

test('una escritura tardía tras retirar la sesión no reabre ni actualiza el perfil',async()=>{
 const api=fakeApi();let release;const h=controllerHarness((url,options)=>options?.method==='POST'?new Promise(resolve=>{release=()=>resolve(api(url,options));}):Promise.resolve(api(url,options)));
 await h.controller.list(); await profileButton(h).click(); h.els['student-change'].click(); const pending=h.els['student-confirm-submit'].click(); h.retire(); release(); await pending;
 assert.equal(h.els['student-profile'].hidden,true); assert.equal(h.els['students-list'].hidden,true); assert.equal(h.els['student-confirm-dialog'].open,false);
});


test('el controlador muestra nombres del catálogo, cero y datos no evaluables',async()=>{
 const api=fakeApi(),h=controllerHarness((url,options)=>Promise.resolve(api(url,options))); await h.controller.list();
 const catalog=api('/admin/courses?action=list').data.data, iot=catalog.find(row=>row.course_id==='iot');
 const title=iot.json_data.titulo || iot.json_data.title || iot.json_data.curso?.titulo || iot.json_data.curso?.title;
 assert.ok(title); const option=h.els['students-course'].children.find(x=>x.value==='iot'); assert.equal(option.textContent,title);
 assert.match(textTree(h.els['students-rows'].children[0]),new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 await profileButton(h,2).click(); assert.match(textTree(h.els['student-courses']),/0 %/);
 await h.els['student-back'].click(); await profileButton(h,5).click(); assert.match(textTree(h.els['student-courses']),/No evaluable/);
});

test('si falla la relectura posterior no reutiliza el perfil anterior',async()=>{
 const api=fakeApi();let profiles=0;const h=controllerHarness((url,options)=>{if(url.includes('action=profile') && ++profiles===2)return Promise.resolve({ok:false,status:503});return Promise.resolve(api(url,options));});
 await h.controller.list();await profileButton(h).click();h.els['student-change'].click();await h.els['student-confirm-submit'].click();
 assert.equal(h.els['student-profile'].hidden,true); assert.match(h.els['students-status'].textContent,/No se pudo cargar el perfil/); assert.equal(h.els['students-rows'].children.length,0); assert.equal(h.focused(),h.els['students-search']); h.els['student-change'].click(); assert.equal(h.els['student-confirm-dialog'].open,false);
});

test('la respuesta de un perfil anterior no reemplaza otro seleccionado después',async()=>{
 const api=fakeApi(),pending=[];const h=controllerHarness((url,options)=>url.includes('action=profile')?new Promise(resolve=>pending.push(()=>resolve(api(url,options)))):Promise.resolve(api(url,options)));
 await h.controller.list(); const old=profileButton(h,0).click(),fresh=profileButton(h,1).click();pending[1]();await fresh;pending[0]();await old;assert.equal(h.els['student-name'].textContent,'estudiante-completo');
});


test('el controlador muestra el estado real tras un conflicto o una escritura de resultado incierto',async()=>{
 for (const scenario of ['conflict','timeout']) {
  const api=fakeApi();
  const h=controllerHarness((url,options)=>{
   if(options?.method==='POST') {
    if(scenario==='conflict') { api(url,options); return Promise.resolve(api(url,options)); }
    api(url,options); return Promise.resolve({ok:false,type:'timeout'});
   }
   return Promise.resolve(api(url,options));
  });
  await h.controller.list();await profileButton(h).click();h.els['student-change'].click();await h.els['student-confirm-submit'].click();
  assert.match(textTree(h.els['student-info']),/Deshabilitada/);assert.equal(h.els['student-change'].textContent,'Rehabilitar cuenta');
  assert.match(h.els['students-status'].textContent,scenario==='conflict'?/cuenta cambió/:/No se confirmó/);
 }
});
