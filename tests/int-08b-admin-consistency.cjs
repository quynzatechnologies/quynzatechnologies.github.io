const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
process.env.TZ = 'America/Bogota';
class Element {
    constructor() { this.children = []; this.style = {}; this.classList = {add(){},remove(){}}; this.value = ''; this.textContent = ''; this.hidden = false; this.parentElement = {appendChild(){}}; }
    appendChild(child) { this.children.push(child); return child; }
    replaceChildren(...children) { this.children = children; }
    addEventListener() {}
    setAttribute() {}
    contains() { return false; }
    focus() {}
    set innerHTML(v) { throw Error('innerHTML inseguro: ' + v); }
}
function environment(script, response = () => []) {
    const nodes = {}, charts = [], calls = [];
    const get = id => nodes[id] ||= new Element();
    const context = { URLSearchParams, console, document: {getElementById:get, querySelector:get, createElement:()=>new Element(), createTextNode:t=>({textContent:t}), addEventListener(){}},
        QuynzaAuthGuard: {isAuthorized:()=>true, ready:async()=>({user:{username:'admin'}}), request:async path=>{calls.push(path); return {ok:true,data: path.includes('/messages/') ? response(path) : {data:response(path)}};}},
        Chart: function(node, config) { charts.push({node,config}); }, confirm:()=>true };
    vm.createContext(context); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'src/frontend', script),'utf8'), context);
    return {context,get,charts,calls,run:s=>vm.runInContext(s,context)};
}
const messages = [
    ['prev','2024-01-31T04:59:59.999Z'], ['start','2024-01-31T05:00:00.000Z'],
    ['end','2024-02-01T04:59:59.999Z'], ['next','2024-02-01T05:00:00.000Z'],
    ['null',null], ['invalid','bad']
].map(([name,created_at],i)=>({id:i,name,email:'mail',message:'hello',subject:i===2?'otro':'soporte',created_at}));
async function messageEnv() { const e=environment('admin/js/messages_admin.js',()=>messages); await e.context.cargarMensajes(); return e; }
function filter(e,from='',to='',search='',subject='') {
    e.get('filter-date-from').value=from; e.get('filter-date-to').value=to; e.get('search-input').value=search; e.get('filter-subject').value=subject;
    e.context.filtrarMensajes(); const root=e.get('messages-container').children[0];
    return root.children.map(row=>row.children[0].children[0].children[0].textContent);
}
const {academic} = require('../devtools/preview/fixtures/mock-analytics.cjs');
class AnalyticsElement {
    constructor(tag='div') { this.tagName=tag; this.children=[]; this.value=''; this.textContent=''; this.hidden=false; this.style={}; this.events={}; }
    appendChild(child) { this.children.push(child); if (this.tagName==='select' && this.children.length===1) this.value=child.value; return child; }
    append(...children) { children.forEach(child=>this.appendChild(child)); }
    replaceChildren(...children) { this.children=[]; if (this.tagName==='select') this.value=''; this.append(...children); }
    addEventListener(type, fn) { this.events[type]=fn; }
    setAttribute() {}
    set innerHTML(value) { throw Error('innerHTML inseguro: '+value); }
}
function analyticsEnv() {
    const ids=['stats-content','stats-status','analytics-reference','analytics-activity','analytics-summary','analytics-states','analytics-stacked','analytics-courses','analytics-comparison','curriculum-comparison','analytics-export','curriculum-head','curriculum-body','curriculum-description','curriculum-caption','curriculum-empty','analytics-filters','filter-course','filter-period','curriculum-course','curriculum-view','curriculum-search','curriculum-sort','curriculum-limit','curriculum-page','curriculum-prev','curriculum-next'];
    const selects=new Set(['filter-course','filter-period','curriculum-course','curriculum-view','curriculum-sort']);
    const nodes=Object.fromEntries(ids.map(id=>[id,new AnalyticsElement(selects.has(id)?'select':'div')]));
    nodes['filter-period'].value='30'; nodes['curriculum-view'].value='lessons'; nodes['curriculum-sort'].value='title'; nodes['curriculum-limit'].value='10';
    const document={getElementById:id=>nodes[id],createElement:tag=>new AnalyticsElement(tag),addEventListener(){}};
    const pending=[], calls=[], listeners={}, identity={user:{id:'admin'},expiresAt:'2099-01-01T00:00:00Z'};
    let authorized=true;
    const guard={identity:()=>authorized?identity:null,isAuthorized:()=>authorized,block:()=>{authorized=false;},request:path=>{
        calls.push(path);
        return path.includes('/admin/courses?') ? Promise.resolve({ok:true,status:200,data:{data:[]}}) : new Promise((resolve,reject)=>pending.push({path,resolve,reject}));
    }};
    const window={addEventListener:(type,fn)=>{listeners[type]=fn;}};
    vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'..','src/frontend/admin/js/stats_admin.js'),'utf8'),
        {window,document,URLSearchParams,Intl,Date,Set,Map,Number,Object,Array,String,clearTimeout(){},setTimeout(){return 1;}});
    const controller=window.QuynzaAcademicAnalytics.create(guard);
    return {nodes,guard,controller,pending,calls,listeners,valid:window.QuynzaAcademicAnalytics.valid,
        resolve:(index,data,status=200)=>pending[index].resolve({ok:status===200,status,data:status===200?{data}:data})};
}
let failures=0;
async function test(id,fn) { try { await fn(); console.log(id+' OK'); } catch(e) { failures++; console.error(id+' FALLO',e.stack); } }
async function main() {
await test('B01',async()=>{const e=await messageEnv();assert.deepEqual(filter(e),[...messages.slice(0,4)].reverse().concat(messages.slice(4)).map(x=>x.name)); assert.deepEqual(filter(e,'','','end','otro'),['end']);});
await test('B02',async()=>{const e=await messageEnv();assert.deepEqual(filter(e,'2024-01-31'),['next','end','start']);});
await test('B03',async()=>{const e=await messageEnv();assert.deepEqual(filter(e,'','2024-01-31'),['end','start','prev']);});
await test('B04',async()=>{const e=await messageEnv();assert.deepEqual(filter(e,'2024-01-31','2024-01-31'),['end','start']);});
await test('B05',async()=>{const e=await messageEnv();assert.equal(e.run("new Date(inicioDiaLocal('2024-01-31')).toISOString()"),'2024-01-31T05:00:00.000Z');assert.equal(e.run("new Date(inicioDiaLocal('2024-01-31', true)).toISOString()"),'2024-02-01T05:00:00.000Z');process.env.TZ='America/New_York';assert.equal(e.run("inicioDiaLocal('2024-03-10',true)-inicioDiaLocal('2024-03-10')"),23*3600000);process.env.TZ='America/Bogota';});
await test('B06',async()=>{const e=await messageEnv();assert.deepEqual(filter(e,'2024-02-01','2024-01-31'),[]);assert.deepEqual(filter(e,'2024-02-30'),[]);assert.ok(!filter(e,'2020-01-01').includes('null'));assert.ok(!filter(e,'2020-01-01').includes('invalid'));});
await test('B07',async()=>{const e=await messageEnv();assert.deepEqual(filter(e,'2024-01-31','2024-01-31','end','otro'),['end']);assert.deepEqual(filter(e,'2024-01-31','2024-01-31','end','soporte'),[]);});
await test('B08',()=>{
    const e=analyticsEnv(); assert.equal(e.valid(academic(null,30),'',30),true);
    for (const value of ['2',-1,1.5,null,false,Infinity]) { const data=academic(null,30); data.summary.enrollments=value; assert.equal(e.valid(data,'',30),false,String(value)); }
    for (const value of [-1,101,'50',false,Infinity]) { const data=academic(null,30); data.summary.average_progress=value; assert.equal(e.valid(data,'',30),false,String(value)); }
});
await test('B09',async()=>{
    const e=analyticsEnv(), data=academic(null,30), load=e.controller.load();
    assert.match(e.pending[0].path,/view=academic-v1/); assert.match(e.pending[0].path,/period=30/);
    assert.equal(data.summary.enrollments,data.courses.reduce((n,c)=>n+c.enrolled,0));
    e.resolve(0,data); await load;
    assert.equal(e.nodes['stats-content'].hidden,false);
    assert.deepEqual(e.nodes['analytics-summary'].children.slice(0,3).map(card=>card.children[1].textContent),['4','4','5']);
    assert.deepEqual(e.nodes['analytics-states'].children.map(row=>row.children[2].textContent),['1','2','1','1']);
    assert.equal(e.calls.filter(path=>path.includes('/admin/stats?')).length,1);
});
await test('B10',async()=>{
    const e=analyticsEnv(), load=e.controller.load(); e.resolve(0,academic(null,30)); await load;
    const rows=e.nodes['analytics-courses'].children;
    assert.equal(rows.find(row=>row.children[0].textContent.includes('logica')).children[3].textContent,'0 %');
    const unavailable=rows.find(row=>row.children[0].textContent.includes('micropython'));
    assert.match(unavailable.children[0].textContent,/no evaluable/); assert.equal(unavailable.children[2].textContent,'No disponible'); assert.equal(unavailable.children[3].textContent,'No disponible');
});
await test('B11',async()=>{
    const e=analyticsEnv();
    const initial=e.controller.load(); e.resolve(0,academic(null,30)); await initial; assert.equal(e.nodes['stats-content'].hidden,false);
    const cases=[data=>{delete data.summary;},data=>{data.version='2';},data=>{data.metadata.period_days=7;},data=>{data.courses[0].states.completed=99;},data=>{data.summary.enrollments++;}];
    for (const mutate of cases) {
        const load=e.controller.load(), data=academic(null,30); mutate(data); e.resolve(e.pending.length-1,data); await load;
        assert.equal(e.nodes['stats-content'].hidden,true); assert.equal(e.nodes['analytics-summary'].children.length,0); assert.match(e.nodes['stats-status'].textContent,/respuesta no es válida/);
    }
    const failed=e.controller.load(); e.resolve(e.pending.length-1,{code:'ACADEMIC_ANALYTICS_UNAVAILABLE'},503); await failed;
    assert.equal(e.nodes['stats-content'].hidden,true); assert.equal(e.nodes['analytics-courses'].children.length,0); assert.match(e.nodes['stats-status'].textContent,/no está disponible/);
    const network=e.controller.load(); e.pending[e.pending.length-1].reject(new Error('red')); await network;
    assert.equal(e.nodes['stats-content'].hidden,true); assert.equal(e.nodes['analytics-summary'].children.length,0); assert.match(e.nodes['stats-status'].textContent,/No se pudo cargar/);
    const empty=academic(null,30); empty.courses=[]; Object.assign(empty.summary,{students_with_rights:0,enrollments:0,active_course_enrollments:0,evaluable_enrollments:0,recent_active_students:0,average_progress:null,completion_rate:null});
    const load=e.controller.load(); e.resolve(e.pending.length-1,empty); await load;
    assert.equal(e.nodes['analytics-courses'].children.length,0); assert.equal(e.nodes['curriculum-body'].children.length,0); assert.match(e.nodes['stats-status'].textContent,/No hay cursos/);
});
await test('B12',async()=>{
    const e=analyticsEnv(), old=e.controller.load(); e.nodes['filter-period'].value='7'; const recent=e.controller.load();
    e.resolve(1,academic(null,7)); await recent; e.resolve(0,academic(null,30)); await old;
    assert.match(e.nodes['analytics-activity'].textContent,/últimos 7 días/);
    const pending=e.controller.load(); e.guard.block(); e.resolve(2,academic(null,7)); await pending;
    assert.equal(e.nodes['stats-content'].hidden,true); assert.equal(e.nodes['analytics-summary'].children.length,0); assert.equal(e.nodes['analytics-courses'].children.length,0);
    const calls=e.calls.length; await e.controller.load(); assert.equal(e.calls.length,calls);
    const crossTab=analyticsEnv(), previous=crossTab.controller.load(); crossTab.resolve(0,academic(null,30)); await previous;
    crossTab.listeners.storage({key:'quynza-session-generation-admin'}); assert.equal(crossTab.nodes['stats-content'].hidden,true); assert.equal(crossTab.nodes['analytics-summary'].children.length,0);
    const safe=analyticsEnv(), data=academic(null,30), attack='<img onerror=1>'; data.courses[0].lessons[0].title=attack;
    const load=safe.controller.load(); safe.resolve(0,data); await load;
    const cell=safe.nodes['curriculum-body'].children.find(row=>row.children[0].textContent===attack).children[0]; assert.equal(cell.children.length,0);
    const m=environment('admin/js/messages_admin.js',()=>[{...messages[0],name:'<img onerror=1>'}]); await m.context.cargarMensajes(); assert.equal(m.get('messages-container').children[0].children[0].children[0].children[0].children[0].textContent,'<img onerror=1>');
});
if(failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
