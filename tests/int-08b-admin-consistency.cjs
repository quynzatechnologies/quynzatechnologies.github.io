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
function chart(e,id) { return e.charts.findLast(c=>c.node===e.get(id)).config.data.datasets[0].data; }
const statsRow = {curso:'logica',usuarios_unicos:'2',total_registros:'4',completados:'2'};
const rows = path => { const view=new URLSearchParams(path.split('?')[1]).get('view'); return ({global:[statsRow], 'actividad-hora':[{curso:'logica',hora:'23',registros:'2'}], 'actividad-dia':[{dia_semana:'1',registros:'2'},{dia_semana:1,registros:'3'}], ranking:[{user_id:'900719925474099312345',curso:'<img>',completadas:'1'}], 'lecciones-populares':[], 'lecciones-abandonadas':[], ultima:[]})[view] || []; };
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
await test('B08',()=>{const e=environment('admin/js/stats_admin.js'); for(const [v,n] of [[2,2],[' 3.5 ',3.5],['0',0],[null,0],[false,0],[' ',0],[{},0],[Infinity,0],['NaN',0]]) assert.equal(e.context.safeNumber(v),n);});
await test('B09',async()=>{const e=environment('admin/js/stats_admin.js',rows);await e.context.cargarEstadisticas();assert.equal(chart(e,'chartDia')[1],5);assert.equal(typeof chart(e,'chartDia')[1],'number');assert.equal(e.calls.length,9);assert.equal(e.get('stats-content').hidden,false);});
await test('B10',()=>{for(const total of [0,'0',4,'4']){const e=environment('admin/js/stats_admin.js');e.context.graficosCompletado([{...statsRow,total_registros:total}]);assert.equal(chart(e,'chartCompletado')[0],Number(total)===0?0:50);}});
await test('B11',async()=>{for(const [view,key,max] of [['actividad-hora','hora',23],['actividad-dia','dia_semana',6]]){for(const value of [0,'0',max,String(max)]){const e=environment('admin/js/stats_admin.js',()=>[{curso:'logica',registros:'1',[key]:value}]);await e.context.fetchJSON('/admin/stats?view='+view);}for(const value of [-1,max+1,1.5,'2.1',null,'',true]){const e=environment('admin/js/stats_admin.js',()=>[{curso:'logica',registros:'1',[key]:value}]);await assert.rejects(e.context.fetchJSON('/admin/stats?view='+view));}}});
await test('B12',async()=>{let e=environment('admin/js/stats_admin.js',rows);await e.context.cargarEstadisticas();const cells=e.get('#tablaRanking tbody').children[0].children;assert.equal(cells[0].textContent,'900719925474099312345');assert.equal(cells[1].textContent,'<img>');e=environment('admin/js/stats_admin.js',path=>path.includes('actividad-dia')?[{dia_semana:'7',registros:'2'}]:rows(path));await e.context.cargarEstadisticas();assert.equal(e.get('stats-content').hidden,true);assert.match(e.get('stats-status').textContent,/No se pudieron/);const m=environment('admin/js/messages_admin.js',()=>[{...messages[0],name:'<img onerror=1>'}]);await m.context.cargarMensajes();assert.equal(m.get('messages-container').children[0].children[0].children[0].children[0].children[0].textContent,'<img onerror=1>');});
if(failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
