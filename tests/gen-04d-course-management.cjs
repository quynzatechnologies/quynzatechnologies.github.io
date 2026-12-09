const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createMockAdmin} = require('../devtools/preview/fixtures/mock-admin.cjs');
const course = () => ({titulo:'Curso ficticio',estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}]});
const url = action => new URL('https://local.test/api/admin/' + action);
const post = (admin,body) => admin.handle(url('courses'),'POST',body);
function setup() {
 const admin = createMockAdmin({iot:course()});
 assert.equal(admin.handle(url('login'),'POST',{username:'admin-demo',password:'admin-local'}).status,200);
 return admin;
}
test('creación de JSON, duplicados y estado inicial',()=>{
 const admin=setup(), imported={...course(),_quynza_course_lifecycle:{status:'active'}};
 const created=post(admin,{action:'create',course_id:'nuevo',json_data:imported});
 assert.equal(created.status,201); assert.equal(created.data.data[0].json_data._quynza_course_lifecycle.status,'draft');
 assert.equal(post(admin,{action:'create',course_id:'nuevo',json_data:course()}).status,409);
 assert.equal(post(admin,{action:'create',course_id:'mal',json_data:{}}).status,400);
});
test('transiciones, conflictos y conservación del estado al importar',()=>{
 const admin=setup();
 let row=admin.handle(url('courses?action=get&course_id=iot'),'GET').data.data;
 let archived=post(admin,{action:'archive',course_id:'iot',expected_updated_at:row.updated_at});
 assert.equal(archived.data.data[0].json_data._quynza_course_lifecycle.status,'archived');
 assert.equal(post(admin,{action:'restore',course_id:'iot',expected_updated_at:row.updated_at}).data.code,'COURSE_CONFLICT');
 row=archived.data.data[0];
 const imported={...course(),_quynza_course_lifecycle:{status:'active'}};
 const saved=post(admin,{action:'save',course_id:'iot',json_data:imported,expected_updated_at:row.updated_at});
 assert.equal(saved.data.data[0].json_data._quynza_course_lifecycle.status,'archived');
 const restored=post(admin,{action:'restore',course_id:'iot',expected_updated_at:saved.data.data[0].updated_at});
 assert.equal(restored.data.data[0].json_data._quynza_course_lifecycle.status,'draft');
 assert.equal(post(admin,{action:'restore',course_id:'iot',expected_updated_at:restored.data.data[0].updated_at}).data.code,'COURSE_TRANSITION_INVALID');
});
test('curso pendiente de integración no puede publicarse',()=>{
 const admin=setup(); const created=post(admin,{action:'create',course_id:'electronica',json_data:course()});
 assert.equal(post(admin,{action:'publish',course_id:'electronica',expected_updated_at:created.data.data[0].updated_at}).data.code,'COURSE_INTEGRATION_PENDING');
});

test('simulador exige sesión administrativa antes de crear',()=>{
 const admin=createMockAdmin({});
 assert.equal(post(admin,{action:'create',course_id:'nuevo',json_data:course()}).status,401);
});
test('listado y ciclo de vida conservan currículo e historial configurado',()=>{
 const admin=setup(), initial=admin.handle(url('courses?action=list'),'GET').data.data;
 assert.ok(initial.some(row=>row.json_data._quynza_course_lifecycle?.status==='draft'));
 assert.ok(initial.some(row=>row.json_data._quynza_course_lifecycle?.status==='archived'));
 const original=admin.handle(url('courses?action=get&course_id=iot'),'GET').data.data;
 const archived=post(admin,{action:'archive',course_id:'iot',expected_updated_at:original.updated_at}).data.data[0];
 const restored=post(admin,{action:'restore',course_id:'iot',expected_updated_at:archived.updated_at}).data.data[0];
 assert.deepEqual(restored.json_data.estructura,original.json_data.estructura);
 assert.equal(restored.json_data._quynza_course_lifecycle.status,'draft');
});
test('dashboard conserva el derecho y oculta el enlace cuando el curso no está disponible',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const id={role:'student',user:{id:'42',username:'demo'},expiresAt:'2099-01-01T00:00:00Z',courseIds:['iot']};
 const session={...id,generation:1};
 const api={generation:()=>({ok:true,value:1}),identity:()=>id,isBlocked:()=>false,withSharedSession:async (_,f)=>f()};
 const window={QuynzaSession:api,QuynzaAPI:{request:async()=>({ok:false,status:409,data:{code:'COURSE_UNAVAILABLE'}})},QuynzaCourseData:{valid:()=>true}};
 const els=new Map(); for(const k of ['dashboard-greeting','dashboard-enabled','dashboard-unknown','dashboard-incomplete','dashboard-in-progress','dashboard-completed']) els.set(k,{});
 const document={getElementById:k=>els.get(k)};
 const nodes={'.dashboard__progress':{},'progress':{},'.dashboard__last':{},'a':{hidden:false}};
 const card={dataset:{course:'iot'},querySelector:k=>nodes[k]};
 vm.runInNewContext(fs.readFileSync('src/frontend/js/academico/dashboard.js','utf8'),{window,document});
 const dashboard=window.QuynzaAcademicDashboard.create(session,[card],()=>assert.fail('El derecho sigue vigente'));
 dashboard.start(); await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.a.hidden,true); assert.match(nodes['.dashboard__progress'].textContent,/Conservas tu derecho/);
});
