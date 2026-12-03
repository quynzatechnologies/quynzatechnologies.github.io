const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const read = p => fs.readFileSync(p, 'utf8');
const valid = JSON.parse(read('products/curso_iot/contenido/curso_iot.json'));
const empty = { ultima_leccion: null, completadas: [], registros: [] };
function storage(initial = {}) {
  const values = { ...initial };
  return { values, getItem: k => values[k] ?? null, setItem: (k,v) => { values[k] = String(v); } };
}
function env(opts = {}) {
  const sessionStorage = opts.session || storage(), localStorage = opts.local || storage({ 'logueado-iot':'true', iot_user_id:'u 1' });
  const elements = {};
  const container = { insertBefore(el) { elements[el.id] = el; } };
  const document = { getElementById(id) { return id === 'content-curso' ? container : elements[id] || null; }, createElement() { return { setAttribute() {} }; } };
  const context = { console, AbortController, setTimeout, clearTimeout, sessionStorage, localStorage, document, fetch: opts.fetch || (() => Promise.reject(Error('offline'))) };
  context.window = context; vm.createContext(context);
  const identity = { role:'student', user:{id:'u 1',username:'test'}, generation:'g' };
  context.QuynzaAuthGuard = { isAuthorized: () => opts.authorized !== false, identity: () => opts.authorized === false ? null : identity, request: (path, options) => context.QuynzaAPI.request(path, options) };
  for (const f of ['api_client','course_data','progreso_api','progreso_state']) vm.runInContext(read('js/'+f+'.js'),context);
  return { context, sessionStorage, localStorage, elements };
}
const response = (data,status=200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data), json: async () => data });

async function edgeChecks() {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  if (!fs.existsSync(edge)) { console.log('EDGE NO EJECUTADA: Microsoft Edge no disponible'); return; }
  const http = require('node:http'), path = require('node:path'), os = require('node:os');
  const { spawn } = require('node:child_process');
  const root = process.cwd();
  const server = http.createServer((req,res) => {
    const url = new URL(req.url, 'http://localhost');
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try {
      let data = fs.readFileSync(file);
      if (url.pathname.endsWith('/index.html')) {
        const course = url.pathname.match(/curso_(iot|logica|micropython)/)[1];
        let html = data.toString('utf8');
        html = html.replace(/<script[^>]*src="(?:\/\/|https?:)[^" ]*"[^>]*><\/script>/g, '');
        html = html.replace(/<script[^>]*src="\/js\/(?:load_html_created|sidebar_nav|skulpt_runner)\.js"[^>]*><\/script>/g, '');
        const shim = `<script>
          const nativeFetch=window.fetch, calls=[], errors=[];
          window.addEventListener('error',e=>errors.push(e.message));
          window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
          window.fetch=(url,opts)=>{
            const target=new URL(typeof url==='string'?url:url.url,location.href);
            if(target.origin===location.origin) { calls.push(target.pathname); return nativeFetch(url,opts); }
            if(target.origin!=='https://api.quynza.co') { errors.push('Unexpected external fetch'); return Promise.reject(Error('External fetch blocked')); }
            calls.push(target.pathname+target.search);
            const session=target.pathname==='/api/login' && target.search==='?action=session';
            return Promise.resolve(new Response(JSON.stringify(session?{role:'student',user:{id:'test',username:'test'},expiresAt:'2099-01-01T00:00:00Z'}:{error:'offline'}),{status:session?200:503,headers:{'Content-Type':'application/json'}}));
          };
          document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{
            const all=document.getElementById('all'), content=document.getElementById('content');
            const probe=document.createElement('div'); probe.id='edge-probe';
            probe.dataset.result=JSON.stringify({visible:!all.hidden && getComputedStyle(all).display!=='none', guard:document.getElementById('auth-guard-status').hidden, lesson:!!content.querySelector('h1') && content.textContent.includes('Visión general del curso'), notice:document.getElementById('progreso-aviso')?.textContent.includes('sincronización'), calls, errors});
            document.body.appendChild(probe);
          },1500));
        </script>`;
        html = html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">'+shim);
        data = Buffer.from(html);
        res.setHeader('Content-Type','text/html; charset=utf-8');
      } else if (file.endsWith('.js')) res.setHeader('Content-Type','application/javascript; charset=utf-8');
      else if (file.endsWith('.json')) res.setHeader('Content-Type','application/json; charset=utf-8');
      res.end(data);
    } catch (_) { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let failures = 0;
  try {
    for (const course of ['iot','logica','micropython']) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(),'quynza-edge-'));
      try {
        const result = await new Promise((resolve,reject)=>{
          const child = spawn(edge,['--headless','--disable-gpu','--no-sandbox','--disable-background-networking','--disable-extensions','--no-first-run','--disable-sync','--user-data-dir='+profile,'--virtual-time-budget=7000','--dump-dom','http://127.0.0.1:'+server.address().port+'/products/curso_'+course+'/contenido/index.html']);
          let out='',err=''; child.stdout.on('data',x=>out+=x); child.stderr.on('data',x=>err+=x);
          const timer=setTimeout(()=>{child.kill();reject(Error('Edge timeout'));},30000);
          child.on('error',reject); child.on('close',code=>{clearTimeout(timer);code===0?resolve(out):reject(Error(err));});
        });
        const probe = result.match(/id="edge-probe" data-result="([^"]+)"/);
        assert.ok(probe, 'No se completó la comprobación del navegador');
        const state = JSON.parse(probe[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
        assert.equal(state.visible,true,'El contenido protegido permanece oculto; llamadas: '+JSON.stringify(state.calls)+'; errores: '+JSON.stringify(state.errors));
        assert.equal(state.guard,true); assert.equal(state.lesson,true); assert.equal(state.notice,true);
        assert.deepEqual(state.errors,[]);
        assert.ok(result.includes('id="progreso-aviso"'));
        assert.ok(result.includes('class="sidebar"'));
        assert.ok(result.includes('id="btn-completar"'));
        assert.equal((result.match(/id="progreso-aviso"/g)||[]).length,1);
        assert.ok(state.calls.includes('/api/login?action=session'));
        assert.ok(state.calls.some(x=>x.includes('academic-get')));
        assert.ok(state.calls.some(x=>x.includes('/api/progreso?')));
        assert.ok(state.calls.includes(`/products/curso_${course}/contenido/curso_${course}.json`));
        assert.ok(state.calls.some(x=>x.includes('/inicio/content.html')));
        console.log('EDGE '+course+' OK: sesión, estructura estática, lección, botón y aviso');
      } catch (error) {
        failures++; console.error('EDGE '+course+' FALLO: '+error.message);
      } finally { try { fs.rmSync(profile,{recursive:true,force:true}); } catch (_) {} }
    }
  } catch (error) {
    if (error.message === 'Edge timeout') { console.error('EDGE FALLO: el navegador excedio el tiempo limite'); process.exitCode = 1; return false; }
    throw error;
  } finally { await new Promise(resolve=>server.close(resolve)); }
  if (failures) { process.exitCode = 1; return false; }
  return true;
}

async function run() {
 const tests = {};
 async function test(id, f) { try { await f(); tests[id] = 'OK'; console.log(id+' OK'); } catch(e) { tests[id] = 'FALLO'; console.error(id+' FALLO',e); process.exitCode=1; } }
 const load = (e,t=15) => e.context.QuynzaCourseData.load('iot','/static.json',t);
 await test('P01',async()=>{let e=env({session:storage({course_json_iot:JSON.stringify(valid)})}); assert.equal((await load(e)).source,'cache');});
 await test('P02',async()=>{let e=env({fetch:async()=>response({data:{json_data:valid}})});assert.equal((await load(e)).source,'backend');assert.ok(e.sessionStorage.values.course_json_iot);});
 for(const [id,kind] of [['P03','http'],['P04','timeout'],['P05','network'],['P06','invalid']]) await test(id,async()=>{let e=env({fetch:async url=>url==='/static.json'?response(valid):kind==='http'?response({error:'x'},503):kind==='timeout'?new Promise(()=>{}):kind==='invalid'?response({data:{json_data:{}}}):Promise.reject(Error('offline'))});assert.equal((await load(e)).source,'static');});
 await test('P07',async()=>{let e=env({session:storage({course_json_iot:'{"estructura":[]}' }),fetch:async()=>response({data:{json_data:valid}})});assert.equal((await load(e)).source,'backend');});
 await test('P08',async()=>{let e=env({session:{getItem(){throw Error()},setItem(){throw Error()}},fetch:async()=>response({data:{json_data:valid}})});assert.equal((await load(e)).source,'backend');});
 await test('P09',async()=>{let e=env({fetch:async url=>url==='/static.json'?response(valid,404):response({},500)});assert.equal((await load(e)).ok,false);});
 await test('P10',async()=>{let e=env({fetch:async url=>url==='/static.json'?response({estructura:[{id:'x',titulo:'x',items:[null]}]}):response({data:{json_data:{estructura:[]}}})});assert.equal((await load(e)).ok,false);});
 await test('P11',async()=>{let e=env();assert.equal((await load(e)).ok,false);});
 await test('P12',async()=>{for(const c of ['iot','logica','micropython']) {let data=JSON.parse(read(`products/curso_${c}/contenido/curso_${c}.json`));let e=env({fetch:async url=>url==='/static.json'?response(data):response({},503)});let r=await e.context.QuynzaCourseData.load(c,'/static.json',15);assert.equal(r.ok,true);assert.equal(e.context.QuynzaCourseData.valid(r.data),true);}});
 await test('P13',async()=>{let e=env({fetch:async()=>response(empty)});let r=await e.context.ProgresoAPI.obtenerProgreso('iot');assert.equal(r.ok,true);});
 await test('P14',async()=>{let l=storage({'logueado-iot':'true',iot_user_id:'u','progreso_local_v2:u%201:iot':JSON.stringify({ultima_leccion:'inicio',completadas:['inicio'],registros:{}})});let e=env({local:l});let s=await e.context.ProgresoState.init('iot',valid.estructura);assert.equal(s.ultima_leccion,'inicio');assert.ok(s.completadas.has('inicio'));});
 await test('P15',async()=>{let e=env();let s=await e.context.ProgresoState.init('iot',valid.estructura);assert.equal(s.ready,true);assert.equal(s.completadas.size,0);});
 await test('P16',async()=>{let e=env();await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.ok(JSON.parse(e.localStorage.values['progreso_local_v2:u%201:iot']).completadas.includes('inicio'));});
 await test('P17',async()=>{let e=env();await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.marcarComoCompletado('iot','inicio');await e.context.ProgresoState.toggleCompletado('iot','inicio');assert.equal(JSON.parse(e.localStorage.values['progreso_local_v2:u%201:iot']).completadas.length,0);});
 await test('P18',async()=>{let e=env({fetch:async (url,opt)=>opt.method==='GET'?response(empty):response({error:'x'},500)});await e.context.ProgresoState.init('iot',valid.estructura);let r=await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.equal(r.reason,'HTTP_ERROR');assert.ok(e.elements['progreso-aviso']);});
 for(const [id,method] of [['P19','obtenerProgreso'],['P20','guardarProgreso']]) await test(id,async()=>{let e=env({fetch:()=>new Promise(()=>{})});const real=e.context.QuynzaAPI.request;e.context.QuynzaAPI.request=(p,o)=>real(p,{...o,timeout:10});let r=await e.context.ProgresoAPI[method]('iot',{leccion_id:'inicio'});assert.equal(r.reason,'TIMEOUT');});
 await test('P21',async()=>{let calls=[];let e=env({fetch:async(url,o)=>{calls.push([url,o]);return response(o.method==='GET'?empty:{message:'Progreso guardado',data:[{user_id:'u 1',leccion_id:JSON.parse(o.body).leccion_id,completado:JSON.parse(o.body).completado,fecha_completado:null,ultima_visita:JSON.parse(o.body).ultima_visita,tiempo_lectura_seg:JSON.parse(o.body).tiempo_lectura_seg}]});}});await e.context.ProgresoAPI.obtenerProgreso('iot');await e.context.ProgresoAPI.guardarProgreso('iot',{leccion_id:'inicio',completado:true,ultima_visita:'2026-01-01T00:00:00Z',tiempo_lectura_seg:3});assert.ok(calls[0][0].endsWith('/progreso?action=obtener&course_id=iot&user_id=u%201'));assert.ok(calls[1][0].endsWith('/progreso?action=guardar'));assert.deepEqual(JSON.parse(calls[1][1].body),{user_id:'u 1',course_id:'iot',leccion_id:'inicio',completado:true,ultima_visita:'2026-01-01T00:00:00Z',tiempo_lectura_seg:3});});
 await test('P22',async()=>{let e=env({fetch:async(url,o)=>o.method==='GET'?response(empty):response({},503)});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');let notice=e.elements['progreso-aviso'];await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.equal(e.elements['progreso-aviso'],notice);assert.equal(Object.keys(e.elements).length,1);});
 await test('P23',async()=>{let e=env({fetch:async(url,o)=>response(o.method==='GET'?empty:{message:'Progreso guardado',data:[{user_id:'u 1',leccion_id:JSON.parse(o.body).leccion_id,completado:JSON.parse(o.body).completado,fecha_completado:null,ultima_visita:JSON.parse(o.body).ultima_visita,tiempo_lectura_seg:JSON.parse(o.body).tiempo_lectura_seg}]})});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');assert.equal(e.elements['progreso-aviso'],undefined);});
 await test('P24',async()=>{let writes=0;let e=env({fetch:async(url,o)=>{if(o.method==='POST') writes++;return response({},503)}});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');await e.context.ProgresoState.marcarComoCompletado('iot','inicio');await e.context.ProgresoState.toggleCompletado('iot','inicio');assert.equal(writes,0);});
 await test('P25',async()=>{let online=false;let e=env({fetch:async url=>url==='/static.json'?response(valid):online?response({data:{json_data:valid}}):response({},503)});assert.equal((await load(e)).source,'static');assert.equal(e.sessionStorage.values.course_json_iot,undefined);online=true;assert.equal((await load(e)).source,'backend');});
 await test('P26',async()=>{let r=spawnSync(process.execPath,['tests/int-02.1-resiliencia.cjs'],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);});
 await test('P27',async()=>{for(const c of ['iot','logica','micropython']){let h=read(`products/curso_${c}/contenido/index.html`);let names=['api_client','course_data','progreso_api','progreso_state',`loader_${c}`];let pos=names.map(n=>h.indexOf('/js/'+n+'.js'));assert.ok(pos.every(x=>x>=0));assert.deepEqual(pos,[...pos].sort((a,b)=>a-b));}});
 await test('P28',async()=>{let local={getItem(k){return k==='logueado-iot'?'true':k==='iot_user_id'?'u':null},setItem(){throw Error('denied')}};let e=env({local,fetch:async()=>response(empty)});await e.context.ProgresoState.init('iot',valid.estructura);assert.match(e.elements['progreso-aviso'].textContent,/No está garantizado/);assert.doesNotMatch(e.elements['progreso-aviso'].textContent,/se conservarán/);});
 await test('EXTRA: HTTP 500 estructura',async()=>{let e=env({fetch:async url=>url==='/static.json'?response(valid):response({},500)});assert.equal((await load(e)).source,'static');});
 await test('EXTRA: cuerpo estatico detenido',async()=>{let e=env({fetch:async url=>url==='/static.json'?{ok:true,json:()=>new Promise(()=>{})}:response({},503)});assert.equal((await load(e)).ok,false);});
 await test('EXTRA: ausencia de usuario',async()=>{let e=env({local:storage(),authorized:false});let r=await e.context.ProgresoAPI.obtenerProgreso('iot');assert.equal(r.reason,'NO_USER');await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');assert.equal(e.elements['progreso-aviso'],undefined);});
 await test('EXTRA: aviso persiste tras exito independiente',async()=>{let count=0;let e=env({fetch:async(url,o)=>o.method==='GET'?response(empty):response({},++count===1?503:200)});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.ok(e.elements['progreso-aviso']);});
 await test('EXTRA: HTTP sin JSON',async()=>{let e=env({fetch:async()=>({ok:false,status:500,text:async()=>'<error>'})});assert.equal((await e.context.ProgresoAPI.obtenerProgreso('iot')).reason,'HTTP_ERROR');});
 if (!process.argv.includes('--edge')) console.log('EDGE NO EJECUTADA: no se solicitó --edge');
 else if (fs.existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')) {
   try { if (await edgeChecks()) console.log('EDGE OK'); } catch (error) { console.error('EDGE FALLO', error); process.exitCode = 1; }
 }
 else console.log('EDGE NO EJECUTADA: Microsoft Edge no disponible');
}
run().catch(e=>{console.error(e);process.exitCode=1});
