const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('src/frontend/js/auth_session.js', 'utf8');
const user = {id:'90071992547409931234', username:'alice'};
const expiresAt = '2030-01-01T00:00:00Z';
const session = role => ({ok:true, status:200, data:{role,user,expiresAt,...(role==='student'?{courseIds:['iot','logica','micropython']}:{})}});
const login = role => ({ok:true, status:200, data:role === 'student' ? {message:'Login correcto',user,expiresAt} : {success:true,admin:true,username:'alice',expiresAt}});
const logout = () => ({ok:true, data:{local:true,remoteRevoked:true}});
const deferred = () => {let resolve, reject; const promise = new Promise((a,b) => {resolve=a; reject=b}); return {promise,resolve,reject};};
function coordinator() {
  const held = new Map();
  return {request(name, options, callback) {
    assert.equal(options.ifAvailable, true);
    assert.ok(['shared','exclusive'].includes(options.mode));
    const current = held.get(name) || [];
    if (current.length && (options.mode === 'exclusive' || current.includes('exclusive'))) return Promise.resolve(callback(null));
    current.push(options.mode); held.set(name,current);
    let result;
    try { result = callback({name,mode:options.mode}); } catch (error) { result = Promise.reject(error); }
    return Promise.resolve(result).finally(() => {current.splice(current.indexOf(options.mode),1); if (!current.length) held.delete(name);});
  }};
}
function setup(request, locks = coordinator(), storage = {}) {
  const calls = [];
  const window = {crypto:require('node:crypto'),name:'', navigator: locks ? {locks} : {}, localStorage:{getItem:k=>storage[k] ?? null,setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]}, QuynzaAPI:{request:(...args)=>{calls.push(args); return request(...args);}}};
  vm.runInNewContext(source,{window});
  return {s:window.QuynzaSession,calls,window};
}
const credentials = {username:'alice',password:'secret'};
(async () => {
 let failures=0;
 async function test(name, fn) {try {await fn(); console.log(name+' OK');} catch (error) {failures++; console.error(name+' FALLO',error);}}
 await test('R01',async()=>{const locks=coordinator(), gate=deferred(); const a=setup(()=>gate.promise,locks), b=setup(()=>{throw Error('POST inesperado')},locks); const first=a.s.login('student',credentials); assert.equal((await b.s.login('student',credentials)).type,'busy'); assert.equal(a.calls.length,1); assert.equal(b.calls.length,0); gate.resolve({ok:false,type:'http',status:401}); await first;});
 await test('R02',async()=>{const locks=coordinator(), gate=deferred(), store={}; const a=setup(()=>gate.promise,locks,store), b=setup(()=>{throw Error('logout inesperado')},locks,store); const first=a.s.login('student',credentials); const result=await b.s.logout('student'); assert.equal(result.type,'busy'); assert.equal(result.ok,false); assert.equal(b.calls.length,0); assert.equal(b.s.isBlocked('student'),true); gate.resolve({ok:false,type:'http',status:401}); await first;});
 await test('R03',async()=>{const locks=coordinator(), one=deferred(), two=deferred(); const a=setup(()=>one.promise,locks), b=setup(()=>two.promise,locks); const x=a.s.login('student',credentials), y=b.s.logout('admin'); assert.equal(a.calls.length,1); assert.equal(b.calls.length,1); one.resolve({ok:false,type:'http',status:401}); two.resolve(logout()); await x; assert.equal((await y).ok,true);});
 await test('R04',async()=>{const locks=coordinator(), gate=deferred(), entered=deferred(); let count=0; const a=setup(()=>{if(++count===1) return Promise.resolve(login('student')); entered.resolve(); return gate.promise;},locks), b=setup(()=>{throw Error('consulta inesperada')},locks); const first=a.s.login('student',credentials); await entered.promise; assert.equal(a.calls.length,2); assert.equal((await b.s.getSession('student')).type,'busy'); gate.resolve(session('student')); assert.equal((await first).ok,true); assert.equal(a.s.identity('student').user.id,user.id);});
 await test('R05',async()=>{const locks=coordinator(), one=deferred(), two=deferred(); const a=setup(()=>one.promise,locks), b=setup(()=>two.promise,locks); const x=a.s.getSession('student'), y=b.s.getSession('student'); assert.equal(a.calls.length,1); assert.equal(b.calls.length,1); one.resolve(session('student')); two.resolve(session('student')); assert.equal((await x).ok,true); assert.equal((await y).ok,true);});
 await test('R06',async()=>{const locks=coordinator(), gate=deferred(); const a=setup(()=>gate.promise,locks), b=setup(()=>{throw Error('POST inesperado')},locks); const first=a.s.getSession('student'); assert.equal((await b.s.login('student',credentials)).type,'busy'); assert.equal(b.calls.length,0); gate.resolve(session('student')); await first;});
 await test('R07',async()=>{for(const failure of [{ok:false,type:'http',status:503},{ok:false,type:'timeout',status:null},new Error('fallo')]) {const locks=coordinator(); let n=0; const a=setup(()=>{if(++n===1) return failure instanceof Error ? Promise.reject(failure) : Promise.resolve(failure); return Promise.resolve(session('student'));},locks); if(failure instanceof Error) await assert.rejects(a.s.getSession('student')); else assert.equal((await a.s.getSession('student')).type,failure.type); assert.equal((await a.s.getSession('student')).ok,true);}});
 await test('R08',async()=>{const locks=coordinator(), gate=deferred(); const a=setup(()=>gate.promise,locks), b=setup(()=>{throw Error('remoto inesperado')},locks); const first=a.s.logout('student'); assert.equal((await b.s.getSession('student')).type,'busy'); assert.equal(b.calls.length,0); gate.resolve(logout()); await first;});
 await test('R09',async()=>{const a=setup(()=>{throw Error('remoto inesperado')},null); for(const [method,args] of [['login',['student',credentials]],['getSession',['admin']],['logout',['student']]]) assert.equal((await a.s[method](...args)).type,'locks-unavailable'); assert.equal(a.calls.length,0); assert.equal(a.s.isBlocked('student'),true);});
 await test('R10',async()=>{const locks=coordinator(), gate=deferred(), store={}; let count=0; const a=setup(()=>++count===1?Promise.resolve(login('student')):gate.promise,locks,store), b=setup(()=>{throw Error('remoto inesperado')},locks,store); const first=a.s.login('student',credentials); await Promise.resolve(); b.s.block('student'); const rejected=await b.s.logout('student'); assert.equal(rejected.type,'busy'); assert.notEqual(rejected.remoteRevoked,true); assert.equal(b.s.isBlocked('student'),true); gate.resolve(session('student')); assert.equal((await first).type,'superseded'); assert.equal(b.s.isBlocked('student'),true); assert.ok(store['quynza-logout-blocked-student']); assert.equal(b.calls.length,0);
  const gate2=deferred(); let n=0; const c=setup(()=>++n===1?Promise.resolve(login('admin')):gate2.promise,locks,store); const older=c.s.login('admin',credentials); await Promise.resolve(); c.s.block('admin'); assert.equal((await c.s.logout('admin')).type,'busy'); gate2.resolve(session('admin')); assert.equal((await older).type,'superseded'); assert.equal(c.s.isBlocked('admin'),true);});
 if(failures) process.exitCode=1;
})();
