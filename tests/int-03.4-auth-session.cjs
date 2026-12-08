const legacyAt9795d83 = require('./helpers/gen-03i4-r2-historical.cjs');
﻿const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') ? p : 'src/frontend/' + p), 'utf8'), exp='2030-01-01T00:00:00Z', user={id:'90071992547409931234',username:'alice'};
const good=(role='student')=>({ok:true,status:200,data:{role,user,expiresAt:exp,...(role==='student'?{courseIds:['iot','logica','micropython']}:{})}});
const login=(role='student')=>({ok:true,status:200,data:role==='student'?{message:'Login correcto',user,expiresAt:exp}:{success:true,admin:true,username:'alice',expiresAt:exp}});
function env(fn){const calls=[];const store={};const window={crypto:require('node:crypto'),navigator:{locks:{request:(_n,_o,callback)=>callback({})}},localStorage:{getItem:k=>store[k] ?? null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},QuynzaAPI:{request:async(p,o)=>{calls.push([p,o]);return fn(p,o,calls.length);}}};vm.runInNewContext(read('js/auth_session.js'),{window,Date,Number,Object,TypeError,JSON});return {session:window.QuynzaSession,calls};}
function api(fetch){const window={};vm.runInNewContext(read('js/api_client.js'),{window,fetch,AbortController,setTimeout,clearTimeout,Promise,JSON,Number,TextDecoder});return window.QuynzaAPI;}

function formEnv(course, initial, loginResult) {
 const handlers={},inputs={usuario:'alice','contrase\u00f1a':'secret',code:'abc','new-usuario':'bob','new-contrase\u00f1a':'password','admin-usuario':'alice','admin-contrase\u00f1a':'secret'}, forms={},alerts=[],store={['logueado-'+course]:'true','logueado-admin':'true'},calls=[],location={href:'',replace(v){this.href=v}},error={innerText:''};
 const form=id=>forms[id]||(forms[id]={dataset:{},button:{disabled:false},querySelector(){return this.button},addEventListener(_,f){handlers[id]=f}});
 const document={addEventListener(name,f){if(name==='DOMContentLoaded')f()},getElementById(id){if(id==='login-admin-form')return form(id);if(id==='admin-login-error')return error;return {value:inputs[id]}}};
 const $=selector=>selector===document?{ready:f=>f()}:{on:(_,f)=>{handlers[selector.slice(1)]=f;form(selector.slice(1))},val:()=>inputs[selector.slice(1)]};
 const context={window:{location},document,$,URLSearchParams,TextEncoder,alert:x=>alerts.push(x),localStorage:{getItem:k=>store[k],setItem:(k,v)=>{store[k]=v}},QuynzaSession:{isBlocked:()=>false,getSession:()=>initial.then(r=>r.ok?{...r,courseIds:[course]}:r),login:async(role,credentials)=>{calls.push([role,credentials]);const r=await loginResult();return r.ok?{...r,courseIds:[course]}:r}},QuynzaAPI:{errorMessage:()=> 'error controlado',request:async(p,o)=>{calls.push([p,o]);return {ok:true,status:200,data:{message:'Usuario registrado con \u00e9xito'}}}}};
 vm.runInNewContext(course==='admin' ? read('admin/js/login_admin.js') : legacyAt9795d83('js/login_'+course+'.js'),context);
 return {form,location,alerts,store,calls,error,submit:id=>handlers[id].call(form(id),{preventDefault(){},stopImmediatePropagation(){}})};
}
const resp=(status,data)=>({status,ok:status>=200&&status<300,text:async()=>typeof data==='string'?data:JSON.stringify(data)});
(async()=>{let failures=0;async function t(n,fn){try{await fn();console.log(n+' OK')}catch(e){failures++;console.error(n+' FALLO',e)}}
await t('P01',async()=>{let url;await api(async u=>(url=u,resp(200,{}))).request('/x');assert.equal(url,'https://api.quynza.co/api/x')});
await t('P02',async()=>{const e=env(async()=>good());await e.session.getSession('student');assert.equal(e.calls[0][1].credentials,'include')});
await t('P03',async()=>{let opts;await api(async(u,o)=>(opts=o,resp(200,{}))).request('/register');assert.equal(opts.credentials,'same-origin')});
await t('P04',async()=>{let aborted=false;let a=api((u,o)=>new Promise((r,j)=>o.signal.addEventListener('abort',()=>{aborted=true;j(Error())})));assert.equal((await a.request('/x',{timeout:5})).type,'timeout');assert.ok(aborted)});
await t('P05',async()=>assert.equal((await api(async()=>resp(200,'<html>')).request('/x')).type,'unexpected'));
await t('P06',()=>{let a=api(()=>{});for(const s of [401,403,429,503])assert.doesNotMatch(a.errorMessage({type:'http',status:s,data:{error:'secret'}}),/secret/)});
for(const [n,role,path] of [['P07','student','/login'],['P08','admin','/admin/login']])await t(n,async()=>{let e=env(async(p)=>p.includes('?')?good(role):login(role));assert.ok((await e.session.login(role,{username:'alice',password:'secret'})).ok);assert.equal(e.calls[0][0],path);assert.equal(e.calls[0][1].method,'POST')});
await t('P09',async()=>{let e=env(()=>{});await assert.rejects(e.session.getSession('__proto__'));assert.equal(e.calls.length,0)});
await t('P10',async()=>{let e=env(async(p)=>p.includes('?')?good():login());await e.session.login('student',{});assert.equal(e.calls[1][0],'/login?action=session')});
await t('P11',async()=>{let e=env(async(p)=>p.includes('?')?{ok:false,type:'http',status:401}:login());assert.equal((await e.session.login('student',{})).type,'absent')});
await t('P12',async()=>{let e=env(async(p)=>p.includes('?')?good('admin'):login());assert.equal((await e.session.login('student',{})).type,'unexpected');e=env(async(p)=>p.includes('?')?{...good(),data:{...good().data,user:{...user,username:'other'}}}:login());assert.equal((await e.session.login('student',{})).type,'unexpected')});
await t('P13',async()=>{let e=env(async()=>good());assert.equal((await e.session.getSession('student')).user.id,user.id)});
await t('P14',async()=>{let e=env(async()=>({...good(),data:{...good().data,expiresAt:'invalid'}}));assert.equal((await e.session.getSession('student')).type,'unexpected')});
await t('P15',async()=>{let e=env(async()=>good());assert.equal((await e.session.getSession('student')).ok,true)});
await t('P16',async()=>{let e=env(async()=>({ok:false,type:'http',status:401}));assert.equal((await e.session.getSession('student')).type,'absent');e=env(async()=>({ok:false,type:'http',status:503}));assert.equal((await e.session.getSession('student')).status,503)});
await t('P17',async()=>{for(const type of ['timeout','network']){let e=env(async()=>({ok:false,type,status:null}));assert.equal((await e.session.getSession('student')).type,type)}});
await t('P18',async()=>{let e=env(async(p)=>good(p.startsWith('/admin')?'admin':'student'));await e.session.getSession('student');await e.session.getSession('admin');assert.equal(e.session.identity('student').role,'student');assert.equal(e.session.identity('admin').role,'admin')});
await t('P19',async()=>{let e=env(async(p)=>p.includes('?')?good():login());await e.session.login('student',{username:'alice',password:'secret'});assert.doesNotMatch(JSON.stringify(e.session.identity('student')),/secret|token/);assert.doesNotMatch(read('js/auth_session.js'),/document\.cookie/)});
await t('P20',async()=>{let n=0,e=env(async()=>++n===1?good():{ok:false,type:'network'});await e.session.getSession('student');await e.session.getSession('student');assert.equal(e.session.identity('student'),null)});
await t('P21',async()=>{let resolve,n=0,e=env(()=>++n===1?new Promise(r=>resolve=r):Promise.resolve(good()));let old=e.session.getSession('student');await e.session.getSession('student');resolve(good('admin'));assert.equal((await old).type,'superseded');assert.equal(e.session.identity('student').role,'student')});
await t('P22',async()=>{let e=env(async()=>({ok:true,data:{local:true,remoteRevoked:true}}));await e.session.logout('admin');assert.equal(e.calls[0][0],'/admin/login?action=logout');assert.equal(e.calls[0][1].method,'POST');assert.equal(e.calls[0][1].credentials,'include')});
for(const [n,value] of [['P23',true],['P24',null]])await t(n,async()=>{let e=env(async()=>({ok:true,data:{local:true,remoteRevoked:value}}));assert.equal((await e.session.logout('student')).remoteRevoked,value)});
await t('P25',async()=>{let e=env(async()=>({ok:false,type:'http',status:503,data:{local:true,remoteRevoked:false}}));assert.equal((await e.session.logout('student')).ok,false)});
await t('P26',async()=>{let e=env(async()=>({ok:false,type:'timeout',status:null}));let r=await e.session.logout('student');assert.equal(r.type,'timeout');assert.equal(r.ok,false);assert.equal(r.local,undefined)});
await t('P27',async()=>{let e=env(async(p)=>p.includes('logout')?{ok:true,data:{local:true,remoteRevoked:true}}:good(p.startsWith('/admin')?'admin':'student'));await e.session.getSession('admin');await e.session.logout('student');assert.equal(e.session.identity('admin').role,'admin')});
await t('P28',()=>assert.doesNotMatch(read('js/auth_session.js'),/localStorage\.clear/));

await t('P29',async()=>{for(const c of ['iot','logica','micropython']){let e=formEnv(c,Promise.resolve({ok:false,type:'absent'}),async()=>({ok:true}));await e.submit('login-form-'+c);assert.equal(e.location.href,'/products/curso_'+c+'/contenido/');assert.equal(e.calls[0][0],'student')}});
await t('P30',async()=>{let e=formEnv('admin',Promise.resolve({ok:false,type:'absent'}),async()=>({ok:true}));await e.submit('login-admin-form');assert.equal(e.location.href,'/admin/dashboard_admin.html');assert.equal(e.calls[0][0],'admin')});
await t('P31',async()=>{let e=formEnv('iot',Promise.resolve({ok:false,type:'absent'}),async()=>({ok:true}));await Promise.resolve();assert.equal(e.location.href,'')});
await t('P32',async()=>{let e=formEnv('iot',Promise.resolve({ok:true}),async()=>({ok:true}));await new Promise(setImmediate);assert.equal(e.location.href,'/products/curso_iot/contenido/')});
await t('P33',async()=>{let e=formEnv('iot',Promise.resolve({ok:false,type:'network'}),async()=>({ok:true}));await Promise.resolve();await e.submit('login-form-iot');assert.equal(e.location.href,'/products/curso_iot/contenido/')});
await t('P34',async()=>{let resolve;let e=formEnv('iot',new Promise(r=>resolve=r),async()=>({ok:false,type:'network'}));await e.submit('login-form-iot');resolve({ok:true});await Promise.resolve();assert.equal(e.location.href,'')});
await t('P35',async()=>{let resolve,e=formEnv('iot',Promise.resolve({ok:false,type:'absent'}),()=>new Promise(r=>resolve=r));let first=e.submit('login-form-iot');await e.submit('login-form-iot');assert.equal(e.calls.length,1);resolve({ok:false,type:'network'});await first});
await t('P36',async()=>{let e=formEnv('iot',Promise.resolve({ok:false,type:'absent'}),async()=>({ok:false,type:'network'}));await e.submit('login-form-iot');assert.equal(e.form('login-form-iot').button.disabled,false)});
await t('P37',async()=>{let e=formEnv('iot',Promise.resolve({ok:false,type:'absent'}),async()=>({ok:true}));await e.submit('register-form');assert.equal(e.calls[0][0],'/register');assert.deepEqual(JSON.parse(e.calls[0][1].body),{code:'abc',username:'bob',password:'password',course_id:'iot'});assert.equal(e.calls[0][1].credentials,undefined)});
await t('P38',()=>{for(const c of ['iot','logica','micropython','admin']){let h=c==='admin' ? read('admin/login_admin.html') : legacyAt9795d83('products/curso_'+c+'/login.html');let a=h.indexOf('/js/api_client.js'),b=h.indexOf('/js/auth_session.js'),d=h.indexOf(c==='admin'?'/admin/js/login_admin.js':'/js/login_'+c+'.js');assert.ok(a>=0&&a<b&&b<d)}});
await t('P39',()=>{for(const c of ['iot','logica','micropython'])assert.ok(legacyAt9795d83('js/login_'+c+'.js').includes('/products/curso_'+c+'/contenido/'));assert.ok(read('admin/js/login_admin.js').includes('/admin/dashboard_admin.html'))});
await t('P40',()=>{for(const p of ['js/login_iot.js','js/login_logica.js','js/login_micropython.js','admin/js/login_admin.js'])assert.doesNotMatch(p.startsWith('admin/') ? read(p) : legacyAt9795d83(p),/localStorage\.(?:setItem|getItem)/)});
if(failures)process.exitCode=1;
})();
