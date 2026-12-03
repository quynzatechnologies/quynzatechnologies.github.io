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
async function main() {
    let failures = 0;
    async function test(id, fn) { try { await fn(); console.log(id + ' OK'); } catch (e) { failures++; console.error(id + ' FALLO', e); } }
    const good = () => ({ok:true, generation:'initial', role:'admin', user:{id:'1', username:'verified'}});
    await test('P01', () => { const e=environment(good); assert.equal(e.nodes.all.hidden,true); });
    await test('P02', async () => { let done; const e=environment(()=>new Promise(r=>done=r)); e.handlers['doc:DOMContentLoaded'](); e.guard.check(); assert.equal(e.calls.length,1); done(good()); await tick(); });
    await test('P03', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); await e.guard.ready(); assert.equal(e.nodes.all.hidden,false); });
    await test('P04', async () => { const e=environment(()=>({ok:false,type:'absent'})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.redirects[0],'/admin/login_admin.html'); });
    await test('P06', async () => { const e=environment(()=>({ok:false,type:'http',status:503})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.nodes.all.hidden,true); assert.equal(e.redirects.length,0); assert.equal(e.nodes['auth-guard-retry'].hidden,false); });
    await test('P07', async () => { const e=environment(()=>({ok:false,type:'network'})); e.handlers['doc:DOMContentLoaded'](); await tick(); assert.equal(e.nodes['auth-guard-retry'].hidden,false); });
    await test('P08', async () => { let success=false; const e=environment(()=>success?good():({ok:false,type:'network'})); e.handlers['doc:DOMContentLoaded'](); await tick(); success=true; await e.guard.check(); assert.equal(e.nodes.all.hidden,false); });
    await test('P10', async () => { const e=environment(good); e.handlers['doc:DOMContentLoaded'](); const r=await e.guard.ready(); assert.equal(r.user.username,'verified'); });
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
    console.log('Pendientes: P05, P09, P11–P33, P36 y P41–P48.');
    // La suite permanece incompleta hasta implementar todos los casos solicitados.
    process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
