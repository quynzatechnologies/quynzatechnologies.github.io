const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createMockApi}=require('../devtools/preview/fixtures/mock-api.cjs');
const {scenarios}=require('../devtools/preview/fixtures/mock-scenarios.cjs');
const url=s=>new URL('https://api.quynza.co/api/'+s);
function setup(){
 class Element{constructor(){this.children=[];this.events={};this.textContent='';this.hidden=false;this.disabled=false;}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}addEventListener(k,f){this.events[k]=f}setAttribute(k,v){this[k]=v}}
 const ids=['overview-cards','overview-academic','overview-products','overview-content','overview-updated','overview-status','overview-refresh','admin-name','usuario-admin'];const nodes=Object.fromEntries(ids.map(id=>[id,new Element()]));const listeners={};
 const document={getElementById:id=>nodes[id],createElement:()=>new Element(),addEventListener(){}};const window={addEventListener:(k,f)=>listeners[k]=f};const identity={expiresAt:'2099-01-01T00:00:00Z'},pending=[];let active=true;
 const guard={identity:()=>active?identity:null,isAuthorized:()=>active,block:()=>{active=false},request:p=>new Promise(resolve=>pending.push({p,resolve}))};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/dashboard_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,Set,Math,setTimeout:()=>1,clearTimeout(){}});
 return {nodes,listeners,guard,pending,api:window.QuynzaAdminOverview,controller:window.QuynzaAdminOverview.create(guard)};
}
const data=()=>({version:'1',generated_at:'2026-12-08T12:00:00Z',consistency:'separate_reads_not_snapshot',sections:{students:{registered:0,enabled:0,disabled:0},courses:{total:0,active:0,draft:0,archived:0},codes:{registered:0,unused:0,used:0,utilization:null,products:[{id:'QET-010',name:null,registered:0,unused:0,used:0,utilization:null}]},messages:null,academic:{enrollments:0,recent_active_students:0,evaluable_enrollments:0,completed_enrollments:0,average_progress:null,completion_rate:null}}});
test('cero, no evaluable y fallo parcial se presentan por separado',async()=>{const x=setup(),p=x.controller.load();x.pending[0].resolve({ok:true,status:200,data:{data:data()}});await p;assert.equal(x.nodes['overview-cards'].children[0].children[1].textContent,'0');assert.equal(x.nodes['overview-cards'].children[3].children[1].textContent,'No disponible');assert.equal(x.nodes['overview-academic'].children[2].children[1].textContent,'No evaluable');assert.match(x.nodes['overview-products'].children[0].children[0].textContent,/QET-010/);assert.match(x.nodes['overview-status'].textContent,/Algunos/);});
test('bloquea solicitudes duplicadas y retira respuestas tras pérdida de sesión',async()=>{const x=setup(),p=x.controller.load();await x.controller.load();assert.equal(x.pending.length,1);x.guard.block();x.pending[0].resolve({ok:true,status:200,data:{data:data()}});await p;assert.equal(x.nodes['overview-content'].hidden,true);assert.equal(x.nodes['overview-cards'].children.length,0);});
test('rechaza agregados incoherentes y errores de transporte',async()=>{const x=setup(),d=data();d.sections.students.enabled=1;assert.equal(x.api.valid(d),false);const p=x.controller.load();x.pending[0].resolve({ok:false,status:503});await p;assert.match(x.nodes['overview-status'].textContent,/No se pudo/);});
test('simulador protegido refleja mutaciones de códigos, cursos, estudiantes y mensajes',()=>{const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend')),call=(u,m='GET',b)=>api.handle(url(u),m,b),overview=()=>call('admin/stats?view=overview-v1').data.data.sections;assert.equal(call('admin/stats?view=overview-v1').status,401);call('admin/login','POST',{username:'admin-demo',password:'admin-local'});let before=overview();assert.equal(call('admin/stats?view=codes-v1','POST',{mode:'manual',product:'QLT-010',equipment:'NEW-I',code:'CODE-I',sold_at:null}).status,201);assert.equal(overview().codes.registered,before.codes.registered+1);assert.equal(call('register','POST',{code:'CODE-I',username:'new-i',password:'demo-local',course_id:'logica'}).status,200);assert.equal(overview().codes.used,before.codes.used+1);assert.equal(overview().students.registered,before.students.registered+1);const row=call('admin/stats?view=students-v1&action=list').data.data.items.find(x=>x.enabled);call('admin/stats?view=students-v1','POST',{id:row.id,version:row.version,enabled:false});assert.equal(overview().students.disabled,before.students.disabled+1);call('admin/messages/mark-read','POST',{id:'demo-1'});assert.equal(overview().messages.read,before.messages.read+1);call('admin/messages/delete','POST',{id:'demo-1'});assert.equal(overview().messages.total,before.messages.total-1);const course={titulo:'Nuevo',estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}]};assert.equal(call('admin/courses','POST',{action:'create',course_id:'nuevo',json_data:course}).status,201);assert.equal(overview().courses.draft,before.courses.draft+1);const detailed=call('admin/stats?view=academic-v1').data.data;assert.equal(overview().academic.completed_enrollments,detailed.courses.reduce((n,c)=>n+c.states.completed,0));});

test('actividad y ciclo de vida alimentan los mismos agregados',()=>{
 const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend')),call=(u,m='GET',b)=>api.handle(url(u),m,b),overview=()=>call('admin/stats?view=overview-v1').data.data.sections;
 call('admin/login','POST',{username:'admin-demo',password:'admin-local'});
 let row=call('admin/courses?action=get&course_id=iot').data.data;
 const active=overview().courses.active;
 assert.equal(call('admin/courses','POST',{action:'archive',course_id:'iot',expected_updated_at:row.updated_at}).status,200);
 assert.equal(overview().courses.active,active-1);
 row=call('admin/courses?action=get&course_id=iot').data.data;
 assert.equal(call('admin/courses','POST',{action:'restore',course_id:'iot',expected_updated_at:row.updated_at}).status,200);
 row=call('admin/courses?action=get&course_id=iot').data.data;
 assert.equal(call('admin/courses','POST',{action:'publish',course_id:'iot',expected_updated_at:row.updated_at}).status,200);
 assert.equal(overview().courses.active,active);
 assert.equal(call('login','POST',{username:'estudiante-demo',password:'demo-local'}).status,200);
 const academicBefore=overview().academic.recent_active_students;
 assert.equal(call('progreso?action=guardar','POST',{course_id:'iot',user_id:'9007199254740993',leccion_id:'inicio',modo:'visita',ultima_visita:new Date().toISOString(),tiempo_lectura_seg:1}).status,200);
 assert.ok(overview().academic.recent_active_students>=academicBefore);
 const detail=call('admin/stats?view=academic-v1').data.data.summary;
 assert.equal(overview().academic.recent_active_students,detail.recent_active_students);
});
