const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto');
const sessionSource = fs.readFileSync('src/frontend/js/auth_session.js','utf8'), guardSource = fs.readFileSync('src/frontend/js/auth_guard.js','utf8');
const deferred = () => { let resolve; const promise = new Promise(r => resolve = r); return {promise,resolve}; };
function coordinator() {
 const held = new Map(), calls = [];
 return {calls, request(name,options,callback) {
  calls.push({name,...options}); assert.equal(options.ifAvailable,true);
  const modes = held.get(name) || [];
  if (modes.length && (options.mode === 'exclusive' || modes.includes('exclusive'))) return Promise.resolve(callback(null));
  modes.push(options.mode); held.set(name,modes);
  let result; try { result = callback({name}); } catch (e) { result = Promise.reject(e); }
  return Promise.resolve(result).finally(()=>{modes.splice(modes.indexOf(options.mode),1); if (!modes.length) held.delete(name)});
 }};
}
const good = role => ({ok:true,status:200,data:{role,user:{id:'1',username:'alice'},expiresAt:'2030-01-01T00:00:00Z'}});
function env({locks=coordinator(), store={}, request, role='admin'}={}) {
 const handlers={}, redirects=[], calls=[], nodes={}; let reloads=0;
 for(const id of ['all','auth-guard-status','auth-guard-message','auth-guard-retry']) nodes[id]={hidden:id==='all',addEventListener(n,f){this[n]=f}};
 const document={documentElement:{dataset:{authRole:role}},getElementById:id=>nodes[id],addEventListener:(n,f)=>handlers['doc:'+n]=f};
 const storage={getItem:k=>store[k] ?? null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}};
 const window={name:'',crypto,navigator:locks?{locks}:{},localStorage:storage,location:{replace:x=>redirects.push(x),reload:()=>reloads++},addEventListener:(n,f)=>handlers[n]=f,QuynzaAPI:{request:(p,o)=>{calls.push([p,o]);return request ? request(p,o) : Promise.resolve(good(role));}}};
 vm.runInNewContext(sessionSource,{window}); vm.runInNewContext(guardSource,{window,document});
 return {window,guard:window.QuynzaAuthGuard,session:window.QuynzaSession,handlers,nodes,calls,store,storage,redirects,locks,reloads:()=>reloads, start:async()=>{handlers['doc:DOMContentLoaded']();await window.QuynzaAuthGuard.ready()}};
}
(async()=>{let failures=0; async function test(id,fn){try{await fn();console.log(id+' OK')}catch(e){failures++;console.error(id+' FALLO',e)}}
 await test('G01',async()=>{const e=env();await e.start();await e.guard.request('/business',{method:'POST',headers:{x:'y'},body:'body',timeout:42,responseType:'array'});const c=e.calls[1];assert.equal(e.locks.calls.at(-1).mode,'shared');assert.equal(c[1].credentials,'include');assert.equal(c[1].method,'POST');assert.equal(c[1].headers.x,'y');assert.equal(c[1].body,'body');assert.equal(c[1].timeout,42);assert.equal(c[1].responseType,'array')});
 await test('G02',async()=>{const a=deferred(),b=deferred();let n=0;const e=env({request:p=>p.includes('session')?Promise.resolve(good('admin')):(++n===1?a.promise:b.promise)});await e.start();const x=e.guard.request('/a'),y=e.guard.request('/b');assert.equal(n,2);a.resolve({ok:true});b.resolve({ok:true});assert.equal((await x).ok,true);assert.equal((await y).ok,true)});
 await test('G03',async()=>{const locks=coordinator(),gate=deferred(),e=env({locks}),other=env({locks,store:e.store,request:()=>Promise.resolve({ok:false,type:'http',status:401})});await e.start();const holding=locks.request('quynza-session-admin',{mode:'exclusive',ifAvailable:true},()=>gate.promise);assert.equal((await e.guard.request('/x')).type,'busy');assert.equal(e.calls.length,1);gate.resolve();await holding;await other.session.login('admin',{});assert.equal((await e.guard.request('/x')).type,'blocked');assert.equal(e.calls.length,1)});
 await test('G04',async()=>{const e=env({request:(p)=>{assert.ok(e.store['quynza-session-generation-admin']);return Promise.resolve(p.includes('logout')?{ok:true,data:{local:true,remoteRevoked:true}}:{ok:false,type:'http',status:401})}});await e.session.login('admin',{});const first=e.store['quynza-session-generation-admin'];await e.session.logout('admin');assert.notEqual(e.store['quynza-session-generation-admin'],first)});
 await test('G05',async()=>{const e=env();await e.start();e.store['quynza-session-generation-admin']='new';assert.equal(e.guard.isAuthorized(),false);assert.equal((await e.guard.request('/x')).type,'blocked');assert.equal(e.calls.length,1)});
 await test('G06',async()=>{const e=env();await e.start();e.handlers.storage({key:'quynza-session-generation-student',oldValue:null,newValue:'x'});assert.equal(e.guard.isAuthorized(),true);e.handlers.storage({key:'quynza-session-generation-admin',oldValue:null,newValue:'x'});assert.equal(e.nodes.all.hidden,true);assert.equal(e.guard.isAuthorized(),false);await e.guard.check();assert.equal(e.nodes.all.hidden,true)});
 await test('G07',async()=>{const gate=deferred(),e=env({request:p=>p.includes('session')?Promise.resolve(good('admin')):gate.promise});await e.start();const pending=e.guard.request('/x');e.handlers.storage({key:'quynza-session-generation-admin',oldValue:null,newValue:'new'});gate.resolve({ok:true,data:{secret:1}});assert.equal((await pending).type,'blocked')});
 await test('G08',async()=>{const e=env();await e.start();e.handlers.pageshow({persisted:false});assert.equal(e.reloads(),0);e.handlers.pagehide();assert.equal(e.nodes.all.hidden,true);e.handlers.pageshow({persisted:true});assert.equal(e.nodes.all.hidden,true);assert.equal(e.reloads(),1)});
 await test('G09',async()=>{const e=env();e.storage.setItem=()=>{throw Error('storage')};assert.equal((await e.session.login('admin',{})).type,'storage');assert.equal((await e.session.logout('admin')).type,'storage');assert.equal(e.calls.length,0);const x=env({locks:null});assert.equal((await x.session.getSession('admin')).type,'locks-unavailable');assert.equal((await x.session.login('admin',{})).type,'locks-unavailable');assert.equal(x.calls.length,0);const y=env();y.storage.getItem=()=>{throw Error('storage')};assert.equal((await y.session.getSession('admin')).type,'storage');assert.equal(y.calls.length,0)});
 await test('G10',async()=>{for(const status of [401,403,503]){const e=env({request:p=>Promise.resolve(p.includes('session')?good('admin'):{ok:false,type:'http',status})});await e.start();assert.equal((await e.guard.request('/x')).status,status);assert.equal(e.nodes.all.hidden,status!==503);assert.equal(e.redirects.length,status===401?1:0)}});
 if(failures)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
