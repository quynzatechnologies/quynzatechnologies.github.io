const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const read = p => fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') ? p : 'src/frontend/' + p), 'utf8');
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
  const identity = { role:'student', courseIds:['iot','logica','micropython'], user:{id:'u 1',username:'test'}, generation:'g' };
  context.QuynzaAuthGuard = { isAuthorized: () => opts.authorized !== false, hasCourseAccess: id => opts.authorized !== false && identity.courseIds.includes(id), identity: () => opts.authorized === false ? null : identity, request: (path, options) => context.QuynzaAPI.request(path, options) };
  for (const f of ['api_client','course_data','progreso_api','progreso_state']) vm.runInContext(read('js/'+f+'.js'),context);
  return { context, sessionStorage, localStorage, elements };
}
const response = (data,status=200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data), json: async () => data });

async function edgeChecks() {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  if (!fs.existsSync(edge)) { console.log('EDGE NO EJECUTADA: Microsoft Edge no disponible'); return false; }
  const http=require('node:http'), path=require('node:path'), os=require('node:os');
  const {spawn}=require('node:child_process'), root=path.resolve(__dirname, '..', 'src', 'frontend');
  let report=null, scripts=[];
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/__edge_report' && req.method==='POST') {
      let body=''; req.on('data',c=>body+=c); req.on('end',()=>{try { if(report) report(JSON.parse(body)); } catch (_) {} res.writeHead(204).end();}); return;
    }
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep)) {res.writeHead(403).end();return;}
    if(url.pathname.endsWith('.js')) scripts.push(url.pathname);
    try {
      let data=fs.readFileSync(file);
      if (/\/products\/curso_(iot|logica|micropython)\/contenido\/index\.html$/.test(url.pathname)) {
        let html=data.toString('utf8');
        html=html.replace(/<script[^>]*src="(?:\/\/|https?:)[^" ]*"[^>]*><\/script>/g,'');
        html=html.replace(/<script[^>]*src="\/js\/(?:load_html_created|sidebar_nav|skulpt_runner)\.js"[^>]*><\/script>/g,'');
        const shim='<script>'+browserProbe.toString()+'; browserProbe();</script>';
        html=html.replace('<meta charset="UTF-8">','<meta charset="UTF-8">'+shim);
        data=Buffer.from(html); res.setHeader('Content-Type','text/html; charset=utf-8');
        res.setHeader('Content-Security-Policy',"default-src 'self' data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'");
      } else if(file.endsWith('.js')) res.setHeader('Content-Type','application/javascript; charset=utf-8');
      else if(file.endsWith('.json')) res.setHeader('Content-Type','application/json; charset=utf-8');
      res.end(data);
    } catch (_) {res.writeHead(404).end();}
  });
  function browserProbe() {
    const nativeFetch=window.fetch, calls=[], errors=[], loaded=[];
    let domReady=false, sessionConfirmed=false;
    window.addEventListener('error',e=>{
      if(e.target && (e.target.src || e.target.href)) errors.push('Recurso: '+new URL(e.target.src || e.target.href,location.href).pathname);
      else errors.push('JavaScript: '+String(e.message).slice(0,200));
    },true);
    window.addEventListener('unhandledrejection',()=>errors.push('Promesa rechazada'));
    document.addEventListener('load',e=>{if(e.target.tagName==='SCRIPT' && e.target.src) loaded.push(new URL(e.target.src).pathname);},true);
    window.fetch=(url,opts)=>{
      const target=new URL(typeof url==='string'?url:url.url,location.href);
      if(target.origin===location.origin) {calls.push(target.pathname);return nativeFetch(url,opts);}
      if(target.origin!=='https://api.quynza.co') {errors.push('Solicitud externa bloqueada');return Promise.reject(Error('External fetch blocked'));}
      calls.push(target.pathname+target.search);
      const session=target.pathname==='/api/login' && target.search==='?action=session';
      if(session) sessionConfirmed=true;
      return Promise.resolve(new Response(JSON.stringify(session?{role:'student',user:{id:'test',username:'test'},expiresAt:'2099-01-01T00:00:00Z',courseIds:['iot','logica','micropython']}:{error:'offline'}),{status:session?200:503,headers:{'Content-Type':'application/json'}}));
    };
    let storage=false; try {localStorage.setItem('__edge_probe','1');storage=localStorage.getItem('__edge_probe')==='1';localStorage.removeItem('__edge_probe');} catch (_) {}
    document.addEventListener('DOMContentLoaded',()=>{domReady=true;});
    function snapshot(){
      const all=document.getElementById('all'),panel=document.getElementById('auth-guard-status'),content=document.getElementById('content');
      const course=location.pathname.match(/curso_(iot|logica|micropython)/)[1];
      const required=['api_client','auth_session','auth_guard','loader_'+course].map(x=>'/js/'+x+'.js');
      const state={domReady,locks:!!navigator.locks,storage,loaded,calls,errors,sessionConfirmed,
        components:required.every(x=>loaded.includes(x)) && !!window.QuynzaAPI && !!window.QuynzaSession && !!window.QuynzaAuthGuard,
        visible:!!all && !all.hidden && getComputedStyle(all).display!=='none',guard:!!panel && panel.hidden,
        message:document.getElementById('auth-guard-message')?.textContent || '',
        lesson:!!content?.querySelector('h1') && content.textContent.includes('Visi\u00f3n general del curso'), unavailable:!!content?.textContent.includes('No se pudo cargar el curso'),
        button:!!document.getElementById('btn-completar'),sidebar:!!document.querySelector('.sidebar'),
        notices:document.querySelectorAll('#progreso-aviso').length,notice:!!document.getElementById('progreso-aviso')?.textContent.includes('sincronizaci\u00f3n')};
      state.complete=state.domReady && state.components && state.sessionConfirmed && state.visible && state.guard && state.unavailable && !state.lesson && !state.button && state.notices===0 && !errors.length && calls.includes('/api/login?action=session') && calls.some(x=>x.includes('academic-get')) && !calls.some(x=>x.includes('/api/progreso?')) && !calls.includes('/products/curso_'+course+'/contenido/curso_'+course+'.json') && !calls.some(x=>x.includes('/inicio/content.html'));
      return state;
    }
    function send(){nativeFetch('/__edge_report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot())}).catch(()=>{});}
    setInterval(send,200);
  }
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  async function check(course) {
    const profile=fs.mkdtempSync(path.join(os.tmpdir(),'quynza-edge-')); scripts=[];
    let latest=null,child;
    try {
      const outcome=await new Promise(resolve=>{
        let finished=false, timer;
        const finish=result=>{if(finished)return;finished=true;clearTimeout(timer);resolve(result);};
        report=state=>{latest=state;if(state.complete) finish('completa');};
        const args=['--headless','--disable-gpu','--no-sandbox','--disable-background-networking','--disable-extensions','--no-first-run','--disable-sync','--user-data-dir='+profile];
        args.push('http://127.0.0.1:'+server.address().port+'/products/curso_'+course+'/contenido/index.html');
        child=spawn(edge,args,{stdio:'ignore'}); timer=setTimeout(()=>finish('tiempo agotado'),30000);
        child.on('error',()=>finish('error al iniciar Edge')); child.on('close',()=>finish('Edge termino antes de completar'));
      });
      if(outcome!=='completa') {
        const stage=!latest?.domReady?'inicio':!latest.components?'carga de componentes':!latest.sessionConfirmed?'sesion':!latest.visible?'guard':!latest.lesson?'estructura o leccion':!latest.notice?'aviso de progreso':'comprobaciones finales';
        throw Error(JSON.stringify({resultado:outcome,etapa:stage,guard:latest?.guard ?? null,mensaje:latest?.message ?? '',solicitudes:latest?.calls ?? [],errores:latest?.errors ?? [],webLocks:latest?.locks ?? null,almacenamiento:latest?.storage ?? null,domReady:latest?.domReady ?? false,componentesCargados:latest?.loaded ?? [],archivosJS:scripts}));
      }
      console.log('EDGE '+course+' OK: sesion y disponibilidad no verificada sin leccion ni progreso');
    } finally {
      report=null;
      if(child && child.pid) {
        if(process.platform==='win32') spawnSync('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore'}); else child.kill();
        await new Promise(resolve=>child.exitCode!==null || child.signalCode!==null ? resolve() : child.once('close',resolve));
      }
      try {fs.rmSync(profile,{recursive:true,force:true});} catch (_) {}
    }
  }
  let failures=0;
  try {
    for(const course of ['iot','logica','micropython']) {
      try {await check(course);} catch(error) {failures++;console.error('EDGE '+course+' FALLO: '+error.message);}
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
  if(failures) {process.exitCode=1;return false;} return true;
}

async function run() {
 const tests = {};
 async function test(id, f) { try { await f(); tests[id] = 'OK'; console.log(id+' OK'); } catch(e) { tests[id] = 'FALLO'; console.error(id+' FALLO',e); process.exitCode=1; } }
 const load = (e,t=15) => e.context.QuynzaCourseData.load('iot','/static.json',t);
 await test('P01',async()=>{let e=env({session:storage({course_json_iot:JSON.stringify(valid)}),fetch:async()=>response({data:{course_id:'iot',json_data:valid}})}); assert.equal((await load(e)).source,'backend'); let offline=env({session:storage({course_json_iot:JSON.stringify(valid)})}); const r=await load(offline); assert.equal(r.ok,false); assert.equal(r.source,null); assert.equal(r.availability,'unknown'); assert.equal(offline.sessionStorage.values.course_json_iot,JSON.stringify(valid));});
 await test('P02',async()=>{let e=env({fetch:async()=>response({data:{course_id:"iot",json_data:valid}})});assert.equal((await load(e)).source,'backend');assert.equal(e.sessionStorage.values.course_json_iot,undefined);});
 for(const [id,kind] of [['P03','http'],['P04','timeout'],['P05','network'],['P06','invalid']]) await test(id,async()=>{let staticCalls=0;let e=env({fetch:async url=>url==='/static.json'?(staticCalls++,response(valid)):kind==='http'?response({error:'x'},503):kind==='timeout'?new Promise(()=>{}):kind==='invalid'?response({data:{json_data:{}}}):Promise.reject(Error('offline'))});const r=await load(e);assert.equal(r.ok,false);assert.equal(r.source,null);assert.equal(r.data,null);assert.equal(r.availability,'unknown');assert.equal(staticCalls,0);});
 await test('P07',async()=>{let e=env({session:storage({course_json_iot:'{"estructura":[]}' }),fetch:async()=>response({data:{course_id:"iot",json_data:valid}})});assert.equal((await load(e)).source,'backend');});
 await test('P08',async()=>{let e=env({session:{getItem(){throw Error()},setItem(){throw Error()}},fetch:async()=>response({data:{course_id:"iot",json_data:valid}})});assert.equal((await load(e)).source,'backend');});
 await test('P09',async()=>{let e=env({fetch:async url=>url==='/static.json'?response(valid,404):response({},500)});assert.equal((await load(e)).ok,false);});
 await test('P10',async()=>{let e=env({fetch:async url=>url==='/static.json'?response({estructura:[{id:'x',titulo:'x',items:[null]}]}):response({data:{json_data:{estructura:[]}}})});assert.equal((await load(e)).ok,false);});
 await test('P11',async()=>{let e=env();assert.equal((await load(e)).ok,false);});
 await test('P12',async()=>{for(const c of ['iot','logica','micropython']) {let data=JSON.parse(read(`products/curso_${c}/contenido/curso_${c}.json`));let e=env({fetch:async url=>url==='/static.json'?response(data):response({},503)});let r=await e.context.QuynzaCourseData.load(c,'/static.json',15);assert.equal(r.ok,false);assert.equal(r.availability,'unknown');assert.equal(r.data,null);}});
 await test('P13',async()=>{let e=env({fetch:async()=>response(empty)});let r=await e.context.ProgresoAPI.obtenerProgreso('iot');assert.equal(r.ok,true);});
 await test('P14',async()=>{let l=storage({'logueado-iot':'true',iot_user_id:'u','progreso_local_v2:u%201:iot':JSON.stringify({ultima_leccion:'inicio',completadas:['inicio'],registros:{}})});let e=env({local:l});let s=await e.context.ProgresoState.init('iot',valid.estructura);assert.equal(s.ultima_leccion,'inicio');assert.ok(s.completadas.has('inicio'));});
 await test('P15',async()=>{let e=env();let s=await e.context.ProgresoState.init('iot',valid.estructura);assert.equal(s.ready,true);assert.equal(s.completadas.size,0);});
 await test('P16',async()=>{let e=env();await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.ok(JSON.parse(e.localStorage.values['progreso_local_v2:u%201:iot']).completadas.includes('inicio'));});
 await test('P17',async()=>{let e=env();await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.marcarComoCompletado('iot','inicio');await e.context.ProgresoState.toggleCompletado('iot','inicio');assert.equal(JSON.parse(e.localStorage.values['progreso_local_v2:u%201:iot']).completadas.length,0);});
 await test('P18',async()=>{let e=env({fetch:async (url,opt)=>opt.method==='GET'?response(empty):response({error:'x'},500)});await e.context.ProgresoState.init('iot',valid.estructura);let r=await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.equal(r.reason,'HTTP_ERROR');assert.ok(e.elements['progreso-aviso']);});
 for(const [id,method] of [['P19','obtenerProgreso'],['P20','guardarProgreso']]) await test(id,async()=>{let e=env({fetch:()=>new Promise(()=>{})});const real=e.context.QuynzaAPI.request;e.context.QuynzaAPI.request=(p,o)=>real(p,{...o,timeout:10});let r=await e.context.ProgresoAPI[method]('iot',{leccion_id:'inicio'});assert.equal(r.reason,'TIMEOUT');});
 await test('P21',async()=>{let calls=[];let e=env({fetch:async(url,o)=>{calls.push([url,o]);return response(o.method==='GET'?empty:{message:'Progreso guardado',data:[{user_id:'u 1',leccion_id:JSON.parse(o.body).leccion_id,completado:JSON.parse(o.body).completado,fecha_completado:null,ultima_visita:JSON.parse(o.body).ultima_visita,tiempo_lectura_seg:JSON.parse(o.body).tiempo_lectura_seg}]});}});await e.context.ProgresoAPI.obtenerProgreso('iot');await e.context.ProgresoAPI.guardarProgreso('iot',{leccion_id:'inicio',completado:true,ultima_visita:'2026-01-01T00:00:00Z',tiempo_lectura_seg:3});assert.ok(calls[0][0].endsWith('/progreso?action=obtener&course_id=iot&user_id=u%201'));assert.ok(calls[1][0].endsWith('/progreso?action=guardar'));assert.deepEqual(JSON.parse(calls[1][1].body),{user_id:'u 1',course_id:'iot',leccion_id:'inicio',completado:true,ultima_visita:'2026-01-01T00:00:00Z',tiempo_lectura_seg:3});});
 await test('P22',async()=>{let e=env({fetch:async(url,o)=>o.method==='GET'?response(empty):response({},503)});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');let notice=e.elements['progreso-aviso'];await e.context.ProgresoState.marcarComoCompletado('iot','inicio');assert.equal(e.elements['progreso-aviso'],notice);assert.equal(Object.keys(e.elements).length,1);});
 await test('P23',async()=>{let body;let e=env({fetch:async(url,o)=>{if(o.method==='GET')return response(empty);body=JSON.parse(o.body);return response({message:'Progreso guardado',data:[{user_id:'u 1',leccion_id:body.leccion_id,completado:false,fecha_completado:null,ultima_visita:body.ultima_visita,tiempo_lectura_seg:body.tiempo_lectura_seg}]});}});await e.context.ProgresoState.init('iot',valid.estructura);let result=await e.context.ProgresoState.onLessonChange('iot','inicio');assert.equal(body.modo,'visita');assert.equal(Object.hasOwn(body,'completado'),false);assert.equal(result.ok,true);assert.equal(e.elements['progreso-aviso'],undefined);});
 await test('P24',async()=>{let writes=0;let e=env({fetch:async(url,o)=>{if(o.method==='POST') writes++;return response({},503)}});await e.context.ProgresoState.init('iot',valid.estructura);await e.context.ProgresoState.onLessonChange('iot','inicio');await e.context.ProgresoState.marcarComoCompletado('iot','inicio');await e.context.ProgresoState.toggleCompletado('iot','inicio');assert.equal(writes,0);});
 await test('P25',async()=>{let online=false;let e=env({fetch:async url=>url==='/static.json'?response(valid):online?response({data:{course_id:"iot",json_data:valid}}):response({},503)});assert.equal((await load(e)).availability,'unknown');assert.equal(e.sessionStorage.values.course_json_iot,undefined);online=true;assert.equal((await load(e)).source,'backend');});
 await test('P26',async()=>{let r=spawnSync(process.execPath,['tests/int-02.1-resiliencia.cjs'],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);});
 await test('P27',async()=>{for(const c of ['iot','logica','micropython']){let h=read(`products/curso_${c}/contenido/index.html`);let names=['api_client','course_data','progreso_api','progreso_state',`loader_${c}`];let pos=names.map(n=>h.indexOf('/js/'+n+'.js'));assert.ok(pos.every(x=>x>=0));assert.deepEqual(pos,[...pos].sort((a,b)=>a-b));}});
 await test('P28',async()=>{let local={getItem(k){return k==='logueado-iot'?'true':k==='iot_user_id'?'u':null},setItem(){throw Error('denied')}};let e=env({local,fetch:async()=>response(empty)});await e.context.ProgresoState.init('iot',valid.estructura);assert.match(e.elements['progreso-aviso'].textContent,/No está garantizado/);assert.doesNotMatch(e.elements['progreso-aviso'].textContent,/se conservarán/);});
 await test('EXTRA: HTTP 500 estructura',async()=>{let e=env({fetch:async url=>url==='/static.json'?response(valid):response({},500)});assert.equal((await load(e)).ok,false);});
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
