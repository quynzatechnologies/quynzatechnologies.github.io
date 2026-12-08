const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const source = p => fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') ? p : 'src/frontend/' + p), 'utf8');
const html = source('contact/index.html');
function harness(handler, options = {}) {
  const defaults = {name:'María Pérez',email:'a.b+tag@example.co',phone:'+57 (123) 456-7890',company:'Quynza',subject:'soporte',message:'Hola <script>alert(1)</script>',hp:''};
  const elements = Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,{value:v}]));
  elements.privacy={checked:true}; elements['contact-submit-btn']={disabled:true,textContent:'Enviar Mensaje'};
  const box=elements['contact-response']={children:[],appendChild(v){this.children.push(v);},set textContent(v){this.children=[];},get textContent(){return this.children.map(x=>x.textContent).join('');}};
  let submit, resets=0, calls=[], disabledAtRegistration; const form=elements['contact-form']={addEventListener(_,fn){disabledAtRegistration=elements['contact-submit-btn'].disabled;if(options.registrationError)throw Error('registration');submit=fn;},reset(){resets++;for(const k of Object.keys(defaults)) elements[k].value='';elements.privacy.checked=false;}};
  if(options.missing) delete elements[options.missing];
  const document={getElementById:id=>elements[id],createElement:()=>({textContent:'',className:''})};
  const store={}; const storage={getItem(k){if(options.readError)throw Error('private');return store[k]??null;},setItem(k,v){if(options.writeError)throw Error('private');store[k]=v;}};
  let now=1000000; class FakeDate extends Date {static now(){return now;}}
  const window={location:{pathname:'/contact/'}}; if(handler)window.QuynzaAPI={request:async (...args)=>{calls.push(args);return handler(...args);}};
  const ctx={window,document,localStorage:storage,TextEncoder,Date:FakeDate,console};vm.createContext(ctx);let initializationError;try{vm.runInContext(source('js/contact.js'),ctx);}catch(error){initializationError=error;}
  return {elements,box,calls,store,window,disabledAtRegistration,initializationError,hasHandler:()=>typeof submit==='function',submit:()=>submit.call(form,{preventDefault(){}}),advance:n=>now+=n,get resets(){return resets;}};
}
const confirmed=()=>({ok:true,status:200,data:{success:true}});
test('protección durante la inicialización',()=>{
 assert.match(html,/<form\b(?=[^>]*\bid="contact-form")(?=[^>]*\bmethod="post")[^>]*>/i);
 assert.match(html,/<button\b(?=[^>]*\bid="contact-submit-btn")(?=[^>]*\bdisabled\b)[^>]*>/i);
 assert.match(html,/<div\b[^>]*id="contact-response"[^>]*>[^<]*no está disponible/i);
 const ready=harness(confirmed);assert.equal(ready.disabledAtRegistration,true);assert.equal(ready.hasHandler(),true);assert.equal(ready.elements['contact-submit-btn'].disabled,false);
 for(const options of [{missing:'name'},{registrationError:true}]){const h=harness(confirmed,options);assert.equal(h.elements['contact-submit-btn'].disabled,true);assert.equal(h.hasHandler(),false);}
 const noApi=harness(null);assert.equal(noApi.hasHandler(),false);assert.equal(noApi.elements['contact-submit-btn'].disabled,true);
});
test('HTML y cliente centralizado', async()=>{
 assert.equal((html.match(/id="contact-response"/g)||[]).length,1);assert.match(html,/aria-live="polite"/);assert.ok(html.indexOf('/js/api_client.js')<html.indexOf('/js/contact.js'));assert.match(html,/id="hp"[^>]*tabindex="-1"/);
 let calls=[];const context={window:{},fetch:async (url,opts)=>{calls.push([url,opts]);return {status:200,ok:true,headers:{get:()=>null},text:async()=>'{"success":true}'}} ,AbortController,TextDecoder,setTimeout,clearTimeout};vm.createContext(context);vm.runInContext(source('js/api_client.js'),context);
 const h=harness(context.window.QuynzaAPI.request);await h.submit();assert.equal(calls[0][0],'https://api.quynza.co/api/contact');assert.equal(calls[0][1].method,'POST');assert.equal(calls[0][1].credentials,'omit');assert.equal(calls[0][1].headers['Content-Type'],'application/json');const body=JSON.parse(calls[0][1].body);assert.equal(body.privacyAccepted,true);assert.equal(body.hp,'');assert.equal(body.source_page,'/contact/');assert.equal(body.message,'Hola <script>alert(1)</script>');assert.match(h.box.textContent,/recibido/);assert.equal(h.resets,1);assert.equal(h.elements['contact-submit-btn'].disabled,false);
});
test('validación, límites y honeypot',async()=>{
 for(const [key,val] of [['name','ab'],['name','x'.repeat(81)],['email','a..b@x.co'],['email','a@-x.co'],['email','a'.repeat(65)+'@x.co'],['phone','+123 45'],['phone','(123)4567890'],['phone','123456789012345678901'],['company','x'.repeat(81)],['subject','ventas'],['message','123456789'],['message','x'.repeat(2001)],['message','abcdefghij\rX'],['name','ab\ncd']]) {const h=harness(confirmed);h.elements[key].value=val;await h.submit();assert.equal(h.calls.length,0,key+': '+val);assert.ok(h.box.textContent);}
 for(const subject of ['soporte','cotizacion','capacitacion','cursos','otro']){const h=harness(confirmed);h.elements.subject.value=subject;h.elements.message.value='1234567890';await h.submit();assert.equal(h.calls.length,1);}
 for(const key of ['privacy','hp']) {const h=harness(confirmed);if(key==='privacy')h.elements.privacy.checked=false;else h.elements.hp.value='bot';await h.submit();assert.equal(h.calls.length,0);}
 const large=harness(confirmed);large.elements.name.value=' '.repeat(17000)+'Ana';await large.submit();assert.equal(large.calls.length,0);assert.match(large.box.textContent,/grande/);
 const path=harness(confirmed);path.window.location.pathname='/foo%20bar';await path.submit();assert.equal(path.calls.length,0);
});
test('respuestas, incertidumbre y conservación',async()=>{
 for(const [result,pattern] of [[{ok:true,status:200,data:{}},/podría haberse recibido/],[{ok:true,status:201,data:{success:true}},/podría haberse recibido/],[{status:400},/datos no son válidos/],[{status:403},/origen/],[{status:405},/incompatible/],[{status:415},/incompatible/],[{status:413},/grande/],[{status:503,data:{code:'SERVICE_UNAVAILABLE'}},/no está disponible/],[{status:503,data:{code:'PERSISTENCE_UNCONFIRMED'}},/podría haberse recibido/],[{status:500,data:{error:'<img src=x onerror=alert(1)>'}},/podría haberse recibido/],[{type:'network',status:null},/podría haberse recibido/],[{type:'timeout',status:null},/podría haberse recibido/],[{type:'unexpected',status:200},/podría haberse recibido/]]){const h=harness(()=>result);await h.submit();assert.match(h.box.textContent,pattern);assert.doesNotMatch(h.box.textContent,/<img|onerror/);assert.equal(h.resets,0);assert.equal(h.elements.name.value,'María Pérez');assert.equal(h.calls.length,1);assert.equal(h.elements['contact-submit-btn'].disabled,false);}
 const thrown=harness(()=>{throw Error('secret')});await thrown.submit();assert.match(thrown.box.textContent,/podría haberse recibido/);assert.equal(thrown.elements['contact-submit-btn'].disabled,false);
});
test('límite local, concurrencia y almacenamiento opcional',async()=>{
 for(const seconds of [12,undefined,0,901]){const h=harness(()=>({status:429,retryAfter:seconds}));await h.submit();assert.match(h.box.textContent,seconds===12?/12 segundos/:/Demasiados intentos/);await h.submit();assert.equal(h.calls.length,1);h.advance((seconds===12?12:60)*1000);await h.submit();assert.equal(h.calls.length,2);}
 let resolve;const h=harness(()=>new Promise(r=>resolve=r));const first=h.submit();assert.equal(h.elements['contact-submit-btn'].disabled,true);await h.submit();assert.equal(h.calls.length,1);resolve(confirmed());await first;assert.equal(h.elements['contact-submit-btn'].disabled,false);assert.equal(h.resets,1);
 const s=harness(confirmed,{readError:true,writeError:true});await s.submit();assert.equal(s.resets,1);assert.match(s.box.textContent,/recibido/);for(const [k,v] of Object.entries({name:'Ana',email:'a@b.co',subject:'otro',message:'1234567890'}))s.elements[k].value=v;s.elements.privacy.checked=true;await s.submit();assert.equal(s.calls.length,1);s.advance(30000);await s.submit();assert.equal(s.calls.length,2);
});
test('Retry-After optativo y respuestas inesperadas sin red',async()=>{
 let header='15', body='<html>secret</html>', status=429, calls=0;
 const ctx={window:{},fetch:async()=>{calls++;return {status,ok:status>=200&&status<300,headers:{get:k=>k.toLowerCase()==='retry-after'?header:null},text:async()=>body}},AbortController,TextDecoder,setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(source('js/api_client.js'),ctx);
 const request=ctx.window.QuynzaAPI.request;let r=await request('/contact',{includeRetryAfter:true});assert.equal(r.type,'unexpected');assert.equal(r.retryAfter,15);
 r=await request('/contact');assert.equal(Object.hasOwn(r,'retryAfter'),false);assert.deepEqual(JSON.parse(JSON.stringify(r)),{ok:false,type:'unexpected',status:429});
 for(const bad of [null,'0','901','-1','2.5','1e2','Wed, 21 Oct 2015 07:28:00 GMT']){header=bad;r=await request('/contact',{includeRetryAfter:true});assert.equal(Object.hasOwn(r,'retryAfter'),false);}
 for(const good of ['1','900']){header=good;r=await request('/contact',{includeRetryAfter:true});assert.equal(r.retryAfter,Number(good));}
 const h=harness((...args)=>request(...args));header='8';await h.submit();assert.match(h.box.textContent,/8 segundos/);assert.doesNotMatch(h.box.textContent,/html|secret/);await h.submit();assert.equal(h.calls.length,1);assert.ok(calls>0);
});

test('cliente maneja timeout y red sin reintento',async()=>{
 let calls=0;const ctx={window:{},fetch:async(_url,opts)=>{calls++;return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('abort'))));},AbortController,TextDecoder,setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(source('js/api_client.js'),ctx);let r=await ctx.window.QuynzaAPI.request('/contact',{timeout:5});assert.equal(r.type,'timeout');assert.equal(calls,1);
 ctx.fetch=async()=>{calls++;throw Error('network')};r=await ctx.window.QuynzaAPI.request('/contact');assert.equal(r.type,'network');assert.equal(calls,2);assert.match(source('js/api_client.js'),/DEFAULT_TIMEOUT = 12000/);
});
