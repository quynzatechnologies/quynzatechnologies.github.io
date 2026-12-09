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
 const names=['students-status','students-list','student-profile','students-filters','students-search','students-course','students-account','students-totals','students-rows','students-empty','students-page','students-prev','students-next','student-back','student-change'];
 const els=Object.fromEntries(names.map(name=>[name,new Element()])), document={getElementById:name=>els[name],createElement:()=>new Element(),addEventListener(){}};
 const identity={expiresAt:'2099-01-01T00:00:00Z'},pending=[],window={addEventListener(){}};
 const guard={identity:()=>identity,isAuthorized:()=>true,request:path=>new Promise(resolve=>pending.push({path,resolve}))};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/students_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,URLSearchParams,setTimeout(){return 1;},clearTimeout(){}});
 const controller=window.QuynzaStudents.create(guard), old=controller.list(), fresh=controller.list();
 const response=registered=>({ok:true,status:200,data:{data:{totals:{registered,enabled:registered,disabled:0},total:0,page:1,limit:20,items:[],course_ids:[],consistency:'separate_reads_not_snapshot'}}});
 pending[1].resolve(response(2)); await fresh; pending[0].resolve(response(9)); await old;
 assert.equal(els['students-totals'].children[0].children[1].textContent,'2');
});
