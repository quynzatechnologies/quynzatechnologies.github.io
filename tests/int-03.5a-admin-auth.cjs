const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') || p.startsWith('src/frontend/') || p === 'package.json' ? p : 'src/frontend/' + p), 'utf8');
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
const validSession = role => ({ok:true,status:200,data:{role,user:{id:'1',username:'alice'},expiresAt:'2030-01-01T00:00:00Z',...(role==='student'?{courseIds:['iot','logica','micropython']}:{})}});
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
    const expected = [...Array.from({length:48},(_,i)=>'P'+String(i+1).padStart(2,'0')), 'LOGIN_UNEXPECTED_200'];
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
    const good = () => ({ok:true, generation:'initial', role:'admin', user:{id:'1', username:'verified'},expiresAt:'2030-01-01T00:00:00Z'});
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
    // DOM simplificado basado en INT-02.3, con sesión y guard reales.
    function page(script, request, store = {}) {
        const e=integrated(request,store);
        function element() { return {children:[],dataset:{},style:{},classList:{add(){},remove(){}},value:'',textContent:'',hidden:false,disabled:false,
            addEventListener(n,f){this[n]=f},append(...xs){xs.forEach(x=>this.appendChild(x))},querySelectorAll(s){return this.children.flatMap(x=>[...(s==='input'&&x.type==='checkbox'?[x]:[]),...(x.querySelectorAll?x.querySelectorAll(s):[])])},appendChild(x){this.children.push(x);return x},replaceChildren(...x){this.children=x},setAttribute(){},contains(){return false},focus(){}}; }
        e.document.getElementById=id=>e.nodes[id] ||= element();
        e.document.querySelector=id=>e.nodes[id] ||= element();
        e.document.createElement=()=>element(); e.document.createTextNode=t=>({textContent:t});
        Object.assign(e.ctx,{confirm:()=>true,alert:()=>{},fetch:async()=>({ok:true}),console});
        e.window.location.hash=''; e.window.open=()=>{};
        vm.runInContext(read('js/course_data.js'),e.ctx); e.ctx.QuynzaCourseData=e.window.QuynzaCourseData; vm.runInContext(read(script),e.ctx); return e;
    }
    const reply = p => p.includes('action=session') ? validSession('admin') :
        p.includes('action=get') ? {ok:true,status:200,data:{data:{course_id:'iot',updated_at:'2026-01-01T00:00:00Z',json_data:{titulo:'IoT',estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}]}}}} :
        p.includes('courses') ? {ok:true,data:{data:[],message:'ok'}} :
        p.includes('messages/list') ? {ok:true,data:[]} :
        p.includes('messages/') ? {ok:true,data:{success:true}} : {ok:true,data:{data:[]}};
    async function authorized(script, request=reply) { const e=page(script,request); e.start(); await e.guard.ready(); await tick(); return e; }
    async function pendingPage(script,hash='') {
        const gate=deferred(), e=page(script,p=>p.includes('action=session')?gate.promise:reply(p));
        e.window.location.hash=hash; e.start(); await tick();
        assert.deepEqual(e.calls.map(x=>x[0]),['/admin/login?action=session']);
        gate.resolve(validSession('admin')); await e.guard.ready(); await tick(); return e;
    }
    await test('P23',async()=>{const e=page('admin/js/dashboard_admin.js',reply,{'logueado-admin':'false','admin-username':'fake'}); e.start(); await e.guard.ready(); await tick(); assert.equal(e.nodes['usuario-admin'].textContent,'alice'); assert.equal(e.nodes['admin-name'].textContent,'alice')});
    await test('P24',()=>{for(const name of ['dashboard','messages','courses','stats']) {const html=read('admin/'+name+'_admin.html'); assert.doesNotMatch(html, /function\s+cerrarSesionAdmin\s*\(/); assert.ok(html.includes('/admin/js/logout_admin.js'));}});
    await test('P25',async()=>{const e=await pendingPage('admin/js/messages_admin.js'); assert.ok(e.calls.some(x=>x[0]==='/admin/messages/list'))});
    await test('P26',async()=>{const e=await authorized('admin/js/messages_admin.js'); await e.ctx.marcarLeido(1); await e.ctx.eliminarMensaje(1); for(const path of ['/admin/messages/list','/admin/messages/mark-read','/admin/messages/delete']) {const c=e.calls.find(x=>x[0]===path); assert.ok(c,path); assert.equal(c[1].credentials,'include'); if(!path.endsWith('list')) assert.equal(c[1].method,'POST')}});
    await test('P27',async()=>{const e=await pendingPage('admin/js/courses_admin.js'); assert.ok(e.calls.some(x=>x[0].includes('action=list')))});
    await test('P28',async()=>{const e=await pendingPage('admin/js/courses_admin.js','#iot'); assert.ok(e.calls.some(x=>x[0].includes('action=get&course_id=iot')))});
    await test('P29',async()=>{const e=await authorized('admin/js/courses_admin.js'); await e.ctx.seleccionarCurso('iot'); for(const action of ['list','get']) {const c=e.calls.find(x=>x[0].includes('action='+action)); assert.ok(c); assert.equal(c[1].credentials,'include')}});
    async function writes() {const e=await authorized('admin/js/courses_admin.js',(p,o)=>p.includes('action=session')||p.includes('action=get')?reply(p):o?.method==='POST'?{ok:true,status:200,data:{data:[{course_id:'iot',updated_at:'2026-01-02T00:00:00Z',json_data:JSON.parse(o.body).json_data}]}}:reply(p)); await e.ctx.seleccionarCurso('iot'); await e.ctx.guardarCambiosJson(); await e.ctx.handleFileUpload({target:{files:[{text:async()=>JSON.stringify({estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}]})}],value:'x'}}); await e.ctx.guardarCambiosJson(); return e.calls.filter(x=>x[1].method==='POST'&&x[0].includes('courses'));}
    await test('P30',async()=>{const c=await writes(); assert.deepEqual(c.map(x=>x[0]),['/admin/courses','/admin/courses']); for(const x of c) assert.equal(x[1].credentials,'include')});
    await test('P31',async()=>{const c=await writes(); assert.equal(c.length,2); for(const x of c) {assert.equal(Object.hasOwn(JSON.parse(x[1].body),'updated_by'),false);assert.ok(Object.hasOwn(JSON.parse(x[1].body),'expected_updated_at'))}});
    await test('P32',async()=>{const e=await pendingPage('admin/js/stats_admin.js'); assert.equal(e.calls.filter(x=>x[0].startsWith('/admin/stats')).length,9)});
    await test('P33',async()=>{const e=await authorized('admin/js/stats_admin.js'); const c=e.calls.filter(x=>x[0].startsWith('/admin/stats?view=')); assert.equal(c.length,9); assert.equal(new Set(c.map(x=>x[0])).size,9); for(const x of c) assert.equal(x[1].credentials,'include')});
    await test('P36',async()=>{const e=await authorized('admin/js/messages_admin.js',p=>p.includes('session')?validSession('admin'):{ok:false,type:'http',status:503}); assert.match(e.nodes['messages-status'].textContent,/HTTP/); assert.equal(e.guard.isAuthorized(),true); assert.equal(e.redirects.length,0); assert.equal(e.nodes.all.hidden,false)});
    await test('P41',()=>{const e=page('admin/js/messages_admin.js',reply); const attack='<img src=x onerror=alert(1)>'; e.ctx.renderizarTabla([{id:1,name:attack,email:attack,subject:attack,message:attack,created_at:'2024-01-01'}]); const button=e.nodes['messages-container'].children[0].children[0].children[0]; assert.equal(button.children[0].children[0].textContent,attack); assert.equal(button.children[1].textContent,attack); assert.equal(button.children[2].textContent,attack); assert.equal(button.children[2].children.length,0)});
    await test('P42',()=>{for(const name of ['dashboard','messages','courses','stats']) {const html=read('admin/'+name+'_admin.html'); assert.match(html,/<div\s+id="all"\s+hidden/); assert.match(html,/#all\[hidden\][\s\S]*?display:\s*none\s*!important/); const scripts=['/js/api_client.js','/js/auth_session.js','/js/auth_guard.js','/admin/js/logout_admin.js','/admin/js/'+name+'_admin.js']; let prev=-1; for(const script of scripts) {const pos=html.indexOf('<script src="'+script+'" defer>'); assert.ok(pos>prev,script); prev=pos} assert.match(html,/id="auth-guard-status"/);}});
    await test('P43',()=>{const dash=read('admin/dashboard_admin.html'), nav=read('admin/js/admin_shell.js'); for(const name of ['messages','courses','stats']) {assert.ok(dash.includes('/admin/'+name+'_admin.html')); assert.ok(read('admin/'+name+'_admin.html').includes('/admin/js/admin_shell.js'))} assert.ok(nav.includes('/admin/dashboard_admin.html')); assert.ok(read('admin/js/login_admin.js').includes('/admin/dashboard_admin.html')); assert.ok(read('admin/js/logout_admin.js').includes('/admin/login_admin.html'))});
    await test('P44',async()=>{const src=read('tests/int-02.1-resiliencia.cjs').split('(async () => {')[0]; const c={require: p => p === './helpers/gen-03i4-r2-historical.cjs' ? require('./helpers/gen-03i4-r2-historical.cjs') : require(p),console,AbortController,setTimeout,clearTimeout,URLSearchParams,TextEncoder}; vm.createContext(c); vm.runInContext(src+'\nthis.harness=harness; this.response=response;',c); for(const course of ['iot','logica','micropython']) {const calls=[]; const h=c.harness(course,async(u,o)=>{calls.push([u,o]);return c.response(200,JSON.stringify({message:'Usuario registrado con éxito'}))}); await h.submit('register-form'); assert.equal(calls.length,1); assert.ok(calls[0][0].endsWith('/register')); assert.equal(calls[0][1].credentials,'same-origin')}});
    await test('P45',async()=>{const store={'progreso_local_iot':'{"lesson":3}','progreso_local_logica':'saved'}; const e=integrated(()=>({ok:true,data:{local:true,remoteRevoked:true}}),store); await e.logout()(); assert.equal(store.progreso_local_iot,'{"lesson":3}'); assert.equal(store.progreso_local_logica,'saved')});
    await test('P46',async()=>{const e=page('admin/js/courses_admin.js',p=>p.includes('session')?validSession('admin'):{ok:false,type:'http',status:404,data:{code:'COURSE_NOT_FOUND'}}); e.start(); await e.guard.ready(); await tick(); await e.ctx.seleccionarCurso('missing'); await e.ctx.guardarCambiosJson(); await e.ctx.handleFileUpload({target:{files:[{text:async()=>'{}'}]}}); assert.equal(e.calls.filter(x=>x[1].method==='POST').length,0); assert.equal(e.nodes['btn-guardar-json'].disabled,true)});
    await test('P47',()=>{for(const file of ['package.json','src/frontend/admin/package.json']) if(fs.existsSync(file)) {const manifest=JSON.parse(read(file)); assert.deepEqual(Object.keys(manifest.dependencies||{}),[])} });
    await test('P48',()=>{for(const file of ['js/api_client.js','js/auth_session.js','js/auth_guard.js',...['dashboard','messages','courses','stats','login','logout'].map(n=>'admin/js/'+n+'_admin.js')]) assert.doesNotMatch(read(file),/https?:\/\/[^\s"']*vercel\.app/i,file)});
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
    if (failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
