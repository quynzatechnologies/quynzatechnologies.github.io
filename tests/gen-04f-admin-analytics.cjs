const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {academic} = require('../devtools/preview/fixtures/mock-analytics.cjs');
const {createMockAdmin} = require('../devtools/preview/fixtures/mock-admin.cjs');
const source = fs.readFileSync('src/frontend/admin/js/stats_admin.js','utf8');
class Element {
  constructor(tag='div') { this.tagName=tag; this.children=[]; this.value=''; this.textContent=''; this.hidden=false; this.style={}; this.events={}; }
  appendChild(el) { this.children.push(el); if (this.tagName === 'select' && this.children.length === 1) this.value=el.value; return el; }
  append(...els) { els.forEach(el=>this.appendChild(el)); }
  replaceChildren(...els) { this.children=[]; if (this.tagName === 'select') this.value=''; this.append(...els); }
  addEventListener(type,fn) { this.events[type]=fn; }
  setAttribute() {}
  click() { this.clicked=true; }
  fire(type) { return this.events[type]({preventDefault(){}}); }
}
function setup() {
  const ids=['stats-content','stats-status','analytics-reference','analytics-activity','analytics-summary','analytics-states','analytics-stacked','analytics-courses','analytics-comparison','curriculum-comparison','analytics-export','curriculum-head','curriculum-body','curriculum-description','curriculum-caption','curriculum-empty','analytics-filters','filter-course','filter-period','curriculum-course','curriculum-view','curriculum-search','curriculum-sort','curriculum-limit','curriculum-page','curriculum-prev','curriculum-next'];
  const nodes=Object.fromEntries(ids.map(id=>[id,new Element(id.includes('course') && !id.includes('analytics-courses') || ['filter-period','curriculum-view','curriculum-sort'].includes(id) ? 'select':'div')]));
  nodes['filter-period'].value='30'; nodes['curriculum-view'].value='lessons'; nodes['curriculum-sort'].value='title'; nodes['curriculum-limit'].value='10';
  const document={getElementById:id=>nodes[id],createElement:tag=>new Element(tag),addEventListener(){}};
  const listeners={}, identity={user:{id:'admin'},expiresAt:'2099-01-01T00:00:00Z'}, pending=[];
  let authorized=true, catalog=[], exported;
  const guard={identity:()=>authorized?identity:null,isAuthorized:()=>authorized,block:()=>{authorized=false;},request:path=>path.includes('/admin/courses?') ? Promise.resolve({ok:true,status:200,data:{data:catalog}}) : new Promise(resolve=>pending.push({path,resolve}))};
  const window={addEventListener:(name,fn)=>{listeners[name]=fn;}};
  const URL={createObjectURL:blob=>{exported=blob;return 'blob:local';},revokeObjectURL(){}};
  vm.runInNewContext(source,{window,document,URL,Blob,URLSearchParams,Intl,Date,Set,Map,Number,Object,Array,String,clearTimeout(){},setTimeout(){return 1;}});
  const controller=window.QuynzaAcademicAnalytics.create(guard);
  const resolve=(index,data,status=200)=>pending[index].resolve({ok:status===200,status,data:status===200?{data}:data});
  return {nodes,guard,controller,pending,resolve,listeners,api:window.QuynzaAcademicAnalytics,setCatalog:rows=>{catalog=rows;},exported:()=>exported};
}
const rowText = el => el.children.map(c=>c.textContent);
test('contrato consolidado, distinción de población y estados',async()=>{
  const x=setup(), p=x.controller.load();
  assert.match(x.pending[0].path,/view=academic-v1/); assert.match(x.pending[0].path,/period=30/);
  x.resolve(0,academic(null,30)); await p;
  const cards=x.nodes['analytics-summary'].children.map(c=>rowText(c));
  assert.equal(cards[0][1],'4'); assert.equal(cards[1][1],'4'); assert.equal(cards[2][1],'5');
  assert.deepEqual(x.nodes['analytics-states'].children.map(c=>c.children[2].textContent),['1','2','1','1']);
  const micro=x.nodes['analytics-courses'].children.find(r=>r.children[0].textContent.includes('micropython'));
  assert.match(micro.children[0].textContent,/no evaluable/); assert.equal(micro.children[2].textContent,'No disponible');
});
test('filtros, actualización, orden y detalle de lecciones',async()=>{
  const x=setup(), p=x.controller.load(); x.resolve(0,academic(null,30)); await p;
  x.nodes['filter-course'].value='logica'; const q=x.controller.load(); assert.match(x.pending[1].path,/course=logica/); x.resolve(1,academic('logica',30)); await q;
  const rows=x.nodes['curriculum-body'].children; assert.equal(rows.length,2);
  const start=rows.find(r=>r.children[0].textContent==='Fundamentos de lógica'); assert.equal(start.children[2].textContent,'1'); assert.equal(start.children[3].textContent,'1'); assert.equal(start.children[4].textContent,'1'); assert.equal(start.children[6].textContent,'0 %');
  x.nodes['curriculum-sort'].value='reach_rate'; x.nodes['curriculum-sort'].fire('change'); assert.equal(x.nodes['curriculum-body'].children[0].children[0].textContent,'Compuertas');
  x.nodes['curriculum-view'].value='modules'; x.nodes['curriculum-view'].fire('change'); assert.equal(x.nodes['curriculum-body'].children[0].children[3].textContent,'4');
  x.nodes['curriculum-view'].value='lessons'; x.nodes['curriculum-view'].fire('change');
  x.nodes['curriculum-search'].value='compuertas'; x.nodes['curriculum-search'].fire('input'); assert.equal(x.nodes['curriculum-body'].children.length,1);
  x.nodes['filter-period'].value='7'; const refresh=x.nodes['analytics-filters'].fire('submit'); assert.match(x.pending[2].path,/period=7/); x.resolve(2,academic('logica',7)); await refresh; await new Promise(resolve=>setImmediate(resolve));
  assert.match(x.nodes['analytics-activity'].textContent,/^0 estudiantes/);
});
test('respuestas tardías, errores, respuesta inválida y pérdida de sesión',async()=>{
  const x=setup(), old=x.controller.load(); x.nodes['filter-period'].value='7'; const newer=x.controller.load();
  x.resolve(1,academic(null,7)); await newer; x.resolve(0,academic(null,30)); await old; assert.match(x.nodes['analytics-activity'].textContent,/últimos 7/);
  const failed=x.controller.load(); x.resolve(2,{code:'ACADEMIC_ANALYTICS_UNAVAILABLE'},503); await failed; assert.equal(x.nodes['stats-content'].hidden,true); assert.match(x.nodes['stats-status'].textContent,/no está disponible/);
  const malformed=x.controller.load(); x.resolve(3,{version:'1'}); await malformed; assert.match(x.nodes['stats-status'].textContent,/respuesta no es válida/);
  const pending=x.controller.load(); x.guard.block(); x.resolve(4,academic(null,7)); await pending; assert.equal(x.nodes['stats-content'].hidden,true); assert.equal(x.nodes['analytics-summary'].children.length,0);
});
test('simulador respeta periodo, filtro, errores y coherencia de agregados',()=>{
  const admin=createMockAdmin({},{}), url=q=>new URL('https://local.test/api/admin/'+q);
  assert.equal(admin.handle(url('stats?view=academic-v1'),'GET').status,401);
  admin.handle(url('login'),'POST',{username:'admin-demo',password:'admin-local'});
  const all=admin.handle(url('stats?view=academic-v1&period=30'),'GET').data.data;
  assert.equal(all.summary.enrollments,all.courses.reduce((n,c)=>n+c.enrolled,0));
  assert.equal(all.summary.evaluable_enrollments,all.courses.reduce((n,c)=>n+c.enrolled-c.states.not_evaluable,0));
  assert.equal(all.summary.students_with_rights,4); assert.equal(all.summary.enrollments,5);
  assert.equal(admin.handle(url('stats?view=academic-v1&period=7'),'GET').data.data.summary.recent_active_students,0);
  assert.equal(admin.handle(url('stats?view=academic-v1&course=micropython'),'GET').data.data.summary.average_progress,null);
  assert.equal(admin.handle(url('stats?view=academic-v1&period=8'),'GET').status,400);
  const error=createMockAdmin({},{analyticsError:true}); error.handle(url('login'),'POST',{username:'admin-demo',password:'admin-local'});
  assert.equal(error.handle(url('stats?view=academic-v1'),'GET').data.code,'ACADEMIC_ANALYTICS_UNAVAILABLE');
});
test('las barras accesibles son HTML y no crean gráficas con ciclo de vida externo',()=>{
  const html=fs.readFileSync('src/frontend/admin/stats_admin.html','utf8');
  assert.match(html,/<table>/); assert.doesNotMatch(html,/<canvas\b|chart\.umd/i);
});

test('comparaciones muestran valores y excluyen indicadores no evaluables',async()=>{
  const x=setup(), p=x.controller.load(); x.resolve(0,academic(null,30)); await p;
  const courses=x.nodes['analytics-comparison'].children;
  assert.equal(courses.length,3);
  assert.equal(x.nodes['analytics-stacked'].children.length,4);
  assert.equal(x.nodes['analytics-stacked'].children[0].style.width,'20%');
  assert.equal(courses[0].children[1].children[2].textContent,'50 %');
  assert.equal(courses[2].children[1].children[2].textContent,'No disponible');
  assert.equal(courses[2].children[1].children[1].children.length,0);
  const lesson=x.nodes['curriculum-comparison'].children[0];
  assert.match(lesson.children[1].textContent,/Población elegible: 2 · Visitantes: 1/);
  assert.equal(lesson.children[2].children[2].textContent,'50 %');
  assert.equal(lesson.children[3].children[2].textContent,'100 %');
});

test('nombres autoritativos y CSV filtrado sin fórmulas ni datos personales',async()=>{
  const x=setup(); x.setCatalog([{course_id:'iot',json_data:{titulo:'Curso de IoT'}}]);
  const data=academic(null,30); data.courses[0].lessons[0].title='=1+1';
  const p=x.controller.load(); x.resolve(0,data); await p; await new Promise(resolve=>setImmediate(resolve));
  assert.match(x.nodes['analytics-courses'].children[0].children[0].textContent,/Curso de IoT/);
  x.nodes['curriculum-search'].value='=1'; x.nodes['curriculum-search'].fire('input');
  x.nodes['analytics-export'].fire('click'); const csv=await x.exported().text();
  assert.match(csv,/"Curso de IoT"/); assert.match(csv,/"'=1\+1"/);
  assert.doesNotMatch(csv,/Sensores|user_id|correo|email/i);
  x.guard.block(); const previous=x.exported(); x.nodes['analytics-export'].fire('click'); assert.equal(x.exported(),previous);
});

test('títulos de contenido y cursos se insertan como texto',async()=>{
  const x=setup(), attack='<img src=x onerror=alert(1)>';
  x.setCatalog([{course_id:'iot',json_data:{titulo:attack}}]);
  const data=academic(null,30); data.courses[0].lessons[0].title=attack;
  const p=x.controller.load(); x.resolve(0,data); await p; await new Promise(resolve=>setImmediate(resolve));
  const course=x.nodes['analytics-courses'].children[0].children[0];
  const lesson=x.nodes['curriculum-body'].children.find(row=>row.children[0].textContent===attack).children[0];
  assert.match(course.textContent,/<img/); assert.equal(course.children.length,0);
  assert.equal(lesson.textContent,attack); assert.equal(lesson.children.length,0);
});

test('paginación curricular sincroniza vistas y exporta todos los resultados filtrados',async()=>{
  const x=setup(), data=academic(null,30), course=data.courses[0], template=course.lessons[0];
  course.lessons=Array.from({length:25},(_,i)=>({...template,id:'l'+i,title:'Lección '+String(i+1).padStart(2,'0'),reach_rate:i}));
  const p=x.controller.load(); x.resolve(0,data); await p; await new Promise(resolve=>setImmediate(resolve));
  const titles=()=>x.nodes['curriculum-body'].children.map(row=>row.children[0].textContent);
  const comparison=()=>x.nodes['curriculum-comparison'].children.map(row=>row.children[0].textContent);
  assert.equal(titles().length,10); assert.deepEqual(comparison(),titles()); assert.match(x.nodes['curriculum-page'].textContent,/1–10 de 25/);
  x.nodes['curriculum-next'].fire('click'); assert.equal(titles()[0],'Lección 11'); assert.deepEqual(comparison(),titles());
  x.nodes['analytics-export'].fire('click'); const csv=await x.exported().text(); assert.match(csv,/Lección 01/); assert.match(csv,/Lección 25/);
  x.nodes['curriculum-limit'].value='20'; x.nodes['curriculum-limit'].fire('change'); assert.equal(titles().length,20); assert.match(x.nodes['curriculum-page'].textContent,/1–20 de 25/);
  x.nodes['curriculum-next'].fire('click'); assert.equal(titles().length,5);
  x.nodes['curriculum-sort'].value='reach_rate'; x.nodes['curriculum-sort'].fire('change'); assert.match(x.nodes['curriculum-page'].textContent,/Página 1/);
  x.nodes['curriculum-search'].value='25'; x.nodes['curriculum-search'].fire('input'); assert.deepEqual(titles(),['Lección 25']); assert.deepEqual(comparison(),titles());
  x.nodes['curriculum-search'].value='ausente'; x.nodes['curriculum-search'].fire('input'); assert.match(x.nodes['curriculum-page'].textContent,/0–0 de 0/); assert.equal(x.nodes['curriculum-next'].disabled,true);
  x.nodes['curriculum-view'].value='modules'; x.nodes['curriculum-view'].fire('change'); assert.match(x.nodes['curriculum-page'].textContent,/Página 1/);
});
