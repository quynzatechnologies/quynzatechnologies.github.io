const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(p, 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
function environment(result) {
    const handlers = {}, nodes = {}, calls = [], redirects = [];
    for (const id of ['all', 'auth-guard-status', 'auth-guard-message', 'auth-guard-retry'])
        nodes[id] = { hidden: id === 'all', textContent: '', addEventListener(n, f) { this[n] = f; } };
    const doc = { documentElement: { dataset: {} }, getElementById: id => nodes[id], addEventListener: (n, f) => { handlers['doc:' + n] = f; } };
    let blocked = false;
    const session = { generation: () => ({ok:true,value:'initial'}), withSharedSession: (_role, operation) => operation(), getSession: async () => { calls.push('session'); return result(); }, isBlocked: () => blocked, invalidate() {} };
    const win = { QuynzaSession: session, QuynzaAPI: { request: async (path, opts) => { calls.push([path, opts]); return {ok:true,data:{}}; } }, location: { replace: v => redirects.push(v) }, addEventListener: (n, f) => { handlers[n] = f; } };
    vm.runInNewContext(read('js/auth_guard.js'), {window: win, document: doc, Promise});
    return {guard: win.QuynzaAuthGuard, win, nodes, calls, handlers, redirects, block: () => { blocked = true; }};
}
const crypto = require('node:crypto');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return {promise, resolve}; };
const validSession = role => ({ok:true,status:200,data:{role,user:{id:'1',username:'alice'},expiresAt:'2030-01-01T00:00:00Z'}});
const validLogin = () => ({ok:true,status:200,data:{success:true,admin:true,username:'alice',expiresAt:'2030-01-01T00:00:00Z'}});
function integrated(request, store = {}) {
    const handlers = {}, nodes = {}, calls = [], redirects = [], reloadHidden = [];
    for (const id of ['all','auth-guard-status','auth-guard-message','auth-guard-retry','stats-status','stats-content','usuario-admin'])
        nodes[id] = {hidden:id === 'all', textContent:'', addEventListener(n,f){this[n]=f}};
    const document = {documentElement:{dataset:{}}, getElementById:id=>nodes[id], addEventListener(n,f){(handlers['doc:'+n] ||= []).push(f)}};
    const storage = {getItem:k=>store[k] ?? null, setItem:(k,v)=>{store[k]=v}, removeItem:k=>{delete store[k]}};
    const window = {name:'',crypto,localStorage:storage,navigator:{locks:{request:(_n,_o,cb)=>cb({})}},
        location:{search:'',replace:x=>redirects.push(x),reload:()=>reloadHidden.push(nodes.all.hidden)},
        addEventListener:(n,f)=>{handlers[n]=f}, QuynzaAPI:{request:(p,o)=>{calls.push([p,o]);return Promise.resolve(request(p,o))},errorMessage:()=> 'error'}};
    const ctx = {window,document,URLSearchParams};
    vm.createContext(ctx);
    vm.runInContext(read('js/auth_session.js'),ctx);
    ctx.QuynzaSession=window.QuynzaSession; ctx.QuynzaAPI=window.QuynzaAPI;
    vm.runInContext(read('js/auth_guard.js'),ctx); ctx.QuynzaAuthGuard=window.QuynzaAuthGuard;
    return {window,document,ctx,handlers,nodes,calls,redirects,storage,store,reloadHidden,session:ctx.QuynzaSession,guard:ctx.QuynzaAuthGuard,
        start(){for(const f of handlers['doc:DOMContentLoaded'] || []) f()},
        logout(){vm.runInContext(read('admin/js/logout_admin.js'),ctx);return ()=>ctx.cerrarSesionAdmin()},
        loginForm(){
            const form={dataset:{},button:{disabled:false},querySelector(){return this.button},addEventListener(_n,f){this.submit=f}};
            Object.assign(nodes,{'login-admin-form':form,'admin-login-error':{innerText:''},'admin-usuario':{value:'alice'},'admin-contraseña':{value:'secret'}});
            vm.runInContext(read('admin/js/login_admin.js'),ctx);
            return {form,submit:()=>form.submit({preventDefault(){},stopImmediatePropagation(){}})};
        }};
}
async function main() {
    let failures = 0;
    const expected = [...Array.from({length:22},(_,i)=>'P'+String(i+1).padStart(2,'0')), 'P34','P35','P37','P38','P39','P40','LOGIN_UNEXPECTED_200'];
    const seen = new Set();
    const watchdog = setTimeout(() => { console.error('FALLO: tiempo límite de la suite; pruebas iniciadas: ' + [...seen].join(', ')); process.exit(1); }, 15000);
    async function test(id, fn) {
        if (!expected.includes(id) || seen.has(id)) { failures++; console.error(id + ' FALLO: identificador inesperado o duplicado'); return; }
        seen.add(id);
        let timer;
        try { await Promise.race([Promise.resolve().then(fn), new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('tiempo límite')),2000)})]); console.log(id + ' OK'); }
        catch (e) { failures++; console.error(id + ' FALLO', e); }
        finally { clearTimeout(timer); }
    }
    const good = () => ({ok:true, generation:'initial', role:'admin', user:{id:'1', username:'verified'}});
    await test('P01', () => { const e=environment(good); assert.equal(e.nodes.all.hidden,true); });
    await test('P02', async () => { let done; const e=environment(()=>new Promise(r=>done=r)); e.handlers['doc:DOMContentLoaded'](); e.guard.check(); assert.equal(e.calls.length,1); done(good()); await tick(); });
    await test('P03', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); await e.guard.ready(); assert.equal(e.nodes.all.hidden,false); });
    await test('P04', async () => { const e=environment(()=>({ok:false,type:'absent'})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.redirects[0],'/admin/login_admin.html'); });
    await test('P06', async () => { const e=environment(()=>({ok:false,type:'http',status:503})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.nodes.all.hidden,true); assert.equal(e.redirects.length,0); assert.equal(e.nodes['auth-guard-retry'].hidden,false); });
    await test('P07', async () => { const e=environment(()=>({ok:false,type:'network'})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.nodes['auth-guard-retry'].hidden,false); });
    await test('P08', async () => { let success=false; const e=environment(()=>success?good():({ok:false,type:'network'})); e.handlers['doc:DOMContentLoaded'](); await tick(); success=true; await e.guard.check(); assert.equal(e.nodes.all.hidden,false); });
    await test('P10', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); const r=await e.guard.ready(); assert.equal(r.user.username,'verified'); });
    await test('P05', async () => {
        const e=integrated(()=>({ok:false,type:'http',status:401}));
        vm.runInContext(read('admin/js/stats_admin.js'),e.ctx);
        e.start(); await tick(); await tick();
        assert.equal(e.nodes.all.hidden,true); assert.equal(e.nodes['stats-status'].textContent,'');
        assert.deepEqual(e.calls.map(c=>c[0]),['/admin/login?action=session']); assert.equal(e.guard.identity(),null);
    });
    await test('P09', async () => {
        const e=integrated(()=>({ok:false,type:'http',status:401}),{'logueado-admin':'true','admin':'true'});
        e.start(); await tick(); assert.equal(e.nodes.all.hidden,true); assert.equal(e.redirects[0],'/admin/login_admin.html');
        assert.equal(e.calls[0][0],'/admin/login?action=session');
    });
    await test('P11', async () => {
        const gate=deferred(),e=integrated(p=>p.includes('logout')?gate.promise:validSession('admin')); e.start(); await e.guard.ready();
        const logout=e.logout(),pending=logout(); assert.equal(e.nodes.all.hidden,true); assert.equal(e.guard.isAuthorized(),false);
        assert.equal(e.session.isBlocked('admin'),true); assert.equal(e.redirects.length,0);
        gate.resolve({ok:true,data:{local:true,remoteRevoked:true}}); await pending;
    });
    await test('P12', async () => {
        const e=integrated(()=>({ok:true,data:{local:true,remoteRevoked:true}})); await e.logout()();
        assert.equal(e.calls[0][0],'/admin/login?action=logout'); assert.equal(e.calls[0][1].method,'POST'); assert.equal(e.calls[0][1].credentials,'include');
    });
    await test('P13', async () => {
        const e=integrated(()=>({ok:true,data:{local:true,remoteRevoked:true}})); await e.logout()();
        assert.equal(e.redirects[0],'/admin/login_admin.html?logout=confirmed');
    });
    await test('P14', async () => {
        const e=integrated(()=>({ok:false,type:'network'})); await e.logout()();
        assert.equal(e.session.isBlocked('admin'),true); assert.equal(e.redirects[0],'/admin/login_admin.html?logout=uncertain');
    });
    await test('P15', async () => {
        const e=integrated(()=>({ok:false,type:'timeout',status:null})); const result=await e.session.logout('admin');
        assert.equal(result.ok,false); assert.equal(result.remoteRevoked,false); assert.equal(result.local,undefined); assert.equal(e.session.isBlocked('admin'),true);
        const x=integrated(()=>({ok:false,type:'timeout',status:null})); await x.logout()(); assert.equal(x.redirects[0],'/admin/login_admin.html?logout=uncertain');
    });
    await test('P16', async () => {
        const e=integrated(()=>validSession('admin')); e.session.block('admin'); e.loginForm(); e.handlers['doc:DOMContentLoaded'][1](); await tick(); await tick();
        assert.equal(e.calls.filter(c=>c[0]==='/admin/login?action=session').length,1); assert.equal(e.redirects.length,0); assert.equal(e.session.isBlocked('admin'),true);
    });
    await test('P17', async () => {
        const e=integrated(p=>p.includes('session')?validSession('admin'):validLogin()); e.session.block('admin'); const form=e.loginForm(); e.handlers['doc:DOMContentLoaded'][1](); await tick();
        await form.submit(); assert.equal(e.session.isBlocked('admin'),false); assert.equal(e.session.identity('admin').user.username,'alice');
        assert.equal(e.redirects.at(-1),'/admin/dashboard_admin.html');
    });
    await test('P18', async () => {
        const e=integrated(p=>p.includes('session')?validSession('admin'):{ok:false,type:'http',status:401}); e.session.block('admin'); const form=e.loginForm(); e.handlers['doc:DOMContentLoaded'][1](); await tick();
        await form.submit(); assert.equal(e.session.isBlocked('admin'),true); assert.equal(e.session.identity('admin'),null); assert.equal(e.redirects.includes('/admin/dashboard_admin.html'),false);
    });
    await test('P19', async () => {
        const e=integrated(p=>p.includes('logout')?{ok:true,data:{local:true,remoteRevoked:true}}:validSession('student'));
        await e.session.getSession('student'); await e.logout()(); assert.equal(e.session.identity('student').role,'student'); assert.equal(e.session.isBlocked('student'),false);
    });
    await test('P20', async () => {
        const gate=deferred(),e=integrated(()=>gate.promise),logout=e.logout(); const first=logout(); await logout();
        assert.equal(e.calls.length,1); gate.resolve({ok:true,data:{local:true,remoteRevoked:true}}); await first; assert.equal(e.redirects.length,1);
    });
    await test('P21', async () => {
        const e=integrated(()=>{throw Error('no debe llamar al backend')}); e.storage.getItem=()=>{throw Error('storage')}; e.start(); await tick();
        assert.equal(e.nodes.all.hidden,true); assert.equal(e.guard.isAuthorized(),false); await e.logout()();
        assert.equal(e.calls.length,0); assert.equal(e.redirects.at(-1),'/admin/login_admin.html?logout=uncertain');
    });
    await test('P22', async () => {
        const e=integrated(()=>validSession('admin')); e.start(); await e.guard.ready();
        const other=integrated(()=>validSession('admin'),e.store); other.session.block('admin');
        e.handlers.storage({key:'quynza-logout-blocked-admin',oldValue:null,newValue:e.store['quynza-logout-blocked-admin']});
        assert.equal(e.guard.identity(),null); assert.equal(e.nodes.all.hidden,true); assert.equal((await e.guard.request('/admin/business')).type,'blocked');
        e.handlers.pagehide(); e.handlers.pageshow({persisted:true}); assert.deepEqual(e.reloadHidden,[true]); assert.equal(e.nodes.all.hidden,true); assert.equal(e.calls.length,1);
    });
    await test('LOGIN_UNEXPECTED_200', async () => {
        let bad=true; const e=integrated(p=>p.includes('session')?validSession('admin'):(bad?{ok:false,type:'unexpected',status:200}:validLogin()));
        await e.session.getSession('admin'); assert.ok(e.session.identity('admin'));
        const result=await e.session.login('admin',{username:'alice',password:'secret'});
        assert.equal(result.type,'unexpected'); assert.equal(result.status,200); assert.equal(e.session.identity('admin'),null); assert.equal(e.session.isBlocked('admin'),true);
        assert.equal(e.calls.length,2); const form=e.loginForm(); e.handlers['doc:DOMContentLoaded'][1](); await tick(); assert.equal(e.redirects.includes('/admin/dashboard_admin.html'),false);
        bad=false; await form.submit(); assert.equal(e.session.isBlocked('admin'),false); assert.equal(e.redirects.at(-1),'/admin/dashboard_admin.html');
        for(const status of [400,401,403,429]) {const x=integrated(()=>({ok:false,type:'http',status})); await x.session.login('admin',{}); assert.equal(x.session.isBlocked('admin'),false);}
    });
    await test('P34', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); await e.guard.ready(); e.win.QuynzaAPI.request=async()=>({ok:false,type:'http',status:401}); await e.guard.request('/admin/x'); assert.equal(e.nodes.all.hidden,true); assert.equal(e.redirects.length,1); await e.guard.request('/admin/x'); assert.equal(e.redirects.length,1); });
    await test('P35', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); await e.guard.ready(); e.win.QuynzaAPI.request=async()=>({ok:false,type:'http',status:403}); await e.guard.request('/admin/x'); assert.equal(e.nodes.all.hidden,true); assert.equal(e.redirects.length,0); });
    await test('P37', async () => { let finish; const e=environment(good); e.handlers['doc:DOMContentLoaded'](); await e.guard.ready(); e.win.QuynzaAPI.request=()=>new Promise(r=>finish=r); const p=e.guard.request('/admin/x'); e.guard.block(); finish({ok:true,data:{}}); assert.equal((await p).type,'blocked'); });
    for (const [id, fn, selector, fields] of [['P38','tablaRanking','#tablaRanking tbody',['user_id','curso','completadas']],['P39','tablaPopulares','#tablaPopulares tbody',['curso','leccion_id','total_completados','visitas']],['P40','tablaAbandonadas','#tablaAbandonadas tbody',['curso','leccion_id','abandonos','total']]]) await test(id, () => {
        const tbody={children:[],replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)}};
        const document={addEventListener(){},querySelector:s=>{assert.equal(s,selector);return tbody},createElement:tag=>({tag,children:[],appendChild(x){this.children.push(x)}})};
        const context={document}; vm.createContext(context); vm.runInContext(read('admin/js/stats_admin.js'),context);
        context[fn]([Object.fromEntries(fields.map(x=>[x,'<img src=x onerror=alert(1)>']))]);
        assert.equal(tbody.children[0].children.length,fields.length);
        assert.ok(tbody.children[0].children.every(x=>x.textContent==='<img src=x onerror=alert(1)>'));
    });
    clearTimeout(watchdog);
    const missing=expected.filter(id=>!seen.has(id));
    if (missing.length || seen.size !== expected.length) { failures++; console.error('FALLO: pruebas omitidas: '+missing.join(', ')); }
    console.log('Pendientes (20): P23–P33, P36 y P41–P48. INT-03.5A sigue incompleta.');
    if (process.argv.slice(2).length !== 1 || process.argv[2] !== '--r1.3a' || failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
