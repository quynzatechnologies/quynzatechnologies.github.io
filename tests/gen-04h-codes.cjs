const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const {createMockApi}=require('../devtools/preview/fixtures/mock-api.cjs');
const {scenarios}=require('../devtools/preview/fixtures/mock-scenarios.cjs');
const url=s=>new URL('https://api.quynza.co/api/'+s);
test('creación administrativa, consulta protegida, registro y activación comparten estado',()=>{
 const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend'));
 const call=(u,m='GET',b)=>api.handle(url(u),m,b);
 assert.equal(call('admin/stats?view=codes-v1&action=list').status,401);
 call('admin/login','POST',{username:'admin-demo',password:'admin-local'});
 const list=()=>call('admin/stats?view=codes-v1&action=list&page=1&limit=20').data.data;
 const before=list();assert.equal(before.totals.registered,5);assert.equal(before.totals.used,2);assert.equal(before.items[0].id,'9007199254740997');
 const base={product:'QLT-010',equipment:'EQUIPO-NUEVO',mode:'manual',code:'histórico 123',sold_at:null};
 assert.equal(call('admin/stats?view=codes-v1','POST',base).status,201);
 assert.equal(call('admin/stats?view=codes-v1','POST',base).status,409);
 assert.equal(call('admin/stats?view=codes-v1','POST',{...base,equipment:'otro'}).status,409);
 assert.equal(call('admin/stats?view=codes-v1','POST',{...base,equipment:'nuevo',product:'QET-010'}).status,400);
 assert.doesNotMatch(JSON.stringify(list()),/histórico 123/);
 assert.equal(call('admin/stats?view=codes-v1&action=list&search=EQUIPO-NUEVO&status=unused').data.data.total,1);
 assert.equal(call('register','POST',{code:base.code,username:'nuevo',password:'demo-local',course_id:'logica'}).status,200);
 assert.equal(call('admin/stats?view=codes-v1&action=list&search=EQUIPO-NUEVO&status=used').data.data.total,1);
 const generated=call('admin/stats?view=codes-v1','POST',{product:'QMT-020',equipment:'EQUIPO-2',mode:'generated',sold_at:'2026-01-01'});
 assert.equal(generated.status,201);assert.match(generated.data.data.generated_code,/^[A-HJ-NP-RT-Z2-9]{10}$/);
 assert.equal(call('login','POST',{username:'nuevo',password:'demo-local'}).status,200);
 assert.equal(call('register?action=activate','POST',{code:generated.data.data.generated_code}).status,200);
 const session=call('login?action=session').data;assert.deepEqual([...session.courseIds].sort(),['iot','logica','micropython']);
 assert.doesNotMatch(JSON.stringify(list()),new RegExp(generated.data.data.generated_code));
});
test('validador de presentación rechaza secretos y conserva fechas opcionales',()=>{
 const window={},document={addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/codes_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,URLSearchParams});
 const item={id:'9007199254740993',equipment:'E',product:'QMT-020',masked_code:'••••••••',used:false,created_at:'2026-01-01T00:00:00Z',sold_at:null,used_at:null};
 const data={totals:{registered:1,unused:1,used:0},total:1,page:1,limit:20,items:[item]};
 assert.equal(window.QuynzaCodes.validList(data),true);
 assert.equal(window.QuynzaCodes.validList({...data,items:[{...item,masked_code:'SECRET'}]}),false);
});
test('diálogo confirma y bloquea envíos duplicados mientras la respuesta está pendiente',async()=>{
 class Element {constructor(){this.children=[];this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.events={};this.open=false;}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}addEventListener(n,f){this.events[n]=f;}focus(){}showModal(){this.open=true;}close(){this.open=false;this.events.close?.();}reportValidity(){return true;}reset(){}click(){if(!this.disabled)return this.events.click?.({preventDefault(){}});}}
 const ids=['codes-status','codes-list','codes-create','code-manual','code-generated','code-confirm','code-success','codes-search','codes-product-filter','codes-state','codes-totals','codes-rows','codes-empty','codes-page','codes-prev','codes-next','code-product','code-courses','code-mode','code-manual-label','codes-form','code-review','code-equipment','code-confirm-description','code-cancel','code-submit','code-sale','code-copy-status','code-copy','code-done','codes-filters','codes-new','codes-back'];
 const els=Object.fromEntries(ids.map(id=>[id,new Element()]));const document={getElementById:id=>els[id],createElement:()=>new Element(),addEventListener(){}};const window={addEventListener(){}};const identity={expiresAt:'2099-01-01T00:00:00Z'};let release,posts=0;
 const guard={identity:()=>identity,isAuthorized:()=>true,request:(p,o)=>{if(o?.method==='POST'){posts++;return new Promise(resolve=>{release=resolve;});}if(p.includes('action=products'))return Promise.resolve({ok:true,data:{data:[{id:'QLT-010',courses:['logica']}]}});return Promise.resolve({ok:true,data:{data:{totals:{registered:0,used:0,unused:0},total:0,page:1,limit:20,items:[]}}});}};
 vm.runInNewContext(fs.readFileSync('src/frontend/admin/js/codes_admin.js','utf8'),{window,document,Intl,Date,Number,Object,Array,String,URLSearchParams,setTimeout(){return 1},clearTimeout(){}});
 const c=window.QuynzaCodes.create(guard);await c.list();await els['codes-new'].click();els['code-product'].value='QLT-010';els['code-mode'].value='manual';els['code-equipment'].value='equipo';els['code-manual'].value='asignado';els['codes-form'].events.submit({preventDefault(){}});assert.equal(els['code-confirm'].open,true);const pending=els['code-submit'].click();els['code-submit'].click();assert.equal(posts,1);release({ok:false,type:'timeout'});await pending;assert.equal(els['code-review'].disabled,true);assert.match(els['codes-status'].textContent,/No se confirmó/);
});
test('activación de código creado conserva los derechos y el progreso previos',()=>{
 const api=createMockApi(scenarios['admin-local'],path.resolve('src/frontend'));const call=(u,m='GET',b)=>api.handle(url(u),m,b);
 call('admin/login','POST',{username:'admin-demo',password:'admin-local'});
 assert.equal(call('admin/stats?view=codes-v1','POST',{mode:'manual',product:'QMT-020',equipment:'EQUIPO-CONSERVA',code:'CONSERVA-2026',sold_at:null}).status,201);
 assert.equal(call('login','POST',{username:'estudiante-demo',password:'demo-local'}).status,200);
 const id='9007199254740993',before=call('progreso?action=obtener&course_id=logica&user_id='+id).data;
 assert.equal(call('register?action=activate','POST',{code:'CONSERVA-2026'}).status,200);
 const after=call('progreso?action=obtener&course_id=logica&user_id='+id).data;
 assert.deepEqual(after,before);assert.deepEqual([...call('login?action=session').data.courseIds].sort(),['iot','logica','micropython']);
});
