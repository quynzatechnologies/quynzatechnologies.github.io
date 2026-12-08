const legacyAt9795d83 = require('./helpers/gen-03i4-r2-historical.cjs');
﻿const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = p => fs.readFileSync('src/frontend/' + p, 'utf8');
const response = (status, body) => ({ status, ok: status >= 200 && status < 300, text: async () => body });
function harness(course, fetchImpl) {
  const handlers = {}, inputs = {usuario:'alice', 'contraseña':'secret', code:'test-code', 'new-usuario':'bob', 'new-contraseña':'password', 'admin-usuario':'alice', 'admin-contraseña':'secret'};
  const forms = {}, alerts = [], storage = {}, location = {href:'', replace(v) {this.href=v;}};
  const errorBox = {innerText:''};
  function form(id) {return forms[id] ||= {dataset:{}, button:{disabled:false}, querySelector() {return this.button;}, addEventListener(_, fn) {handlers[id]=fn;}};}
  const document = {readyState:'loading', addEventListener(name, fn) {if(name==='DOMContentLoaded') fn();}, getElementById(id) {if(id==='login-admin-form') return form(id); if(id==='admin-login-error') return errorBox; return {value:inputs[id]};}};
  function $(selector) {if(selector===document) return {ready(fn){fn();}}; const id=selector.slice(1); return {on(_,fn){handlers[id]=fn; form(id);}, val(){return inputs[id];}};}
  let verified=false;
  const context={window:{location}, document, $, localStorage:{getItem:k=>storage[k] ?? null,setItem:(k,v)=>storage[k]=String(v),removeItem:k=>delete storage[k]}, alert:v=>alerts.push(v), fetch:async (url, opts) => {
    if (url.endsWith('?action=session')) {
      if (!verified) return response(401, JSON.stringify({error:'Sesion invalida'}));
      return response(200, JSON.stringify({role:course==='admin'?'admin':'student',user:{id:'42',username:'alice'},expiresAt:'2030-01-01T00:00:00Z',courseIds:['iot','logica','micropython']}));
    }
    const r=await fetchImpl(url,opts);
    if (url.endsWith('/login') && opts.method === 'POST' && r.ok) {
      const text=await r.text(); let data;
      try { data=JSON.parse(text); } catch { return response(r.status,text); }
      verified=true; return response(r.status,JSON.stringify(data));
    }
    return r;
  }, AbortController, TextEncoder, setTimeout, clearTimeout, console};
  context.window.crypto=require('node:crypto'); context.window.localStorage=context.localStorage; context.window.navigator={locks:{request:(_n,_o,callback)=>callback({})}}; context.URLSearchParams=URLSearchParams;
  vm.createContext(context); vm.runInContext(source('js/api_client.js'),context); context.QuynzaAPI=context.window.QuynzaAPI;
  vm.runInContext(source('js/auth_session.js'),context); context.QuynzaSession=context.window.QuynzaSession;
  vm.runInContext(course==='admin' ? source('admin/js/login_admin.js') : legacyAt9795d83(`js/login_${course}.js`),context);
  const submit = id => handlers[id].call(form(id),{preventDefault(){},stopImmediatePropagation(){}});
  return {context, submit, form, alerts, storage, location, errorBox};
}
(async () => {
 let count=0;
 for (const course of ['iot','logica','micropython']) {
  const calls=[]; const h=harness(course,async (url,opts)=>{calls.push([url,opts]);return response(200,JSON.stringify(url.endsWith('/login')?{message:'Login correcto',user:{id:'42',username:'alice'},expiresAt:'2030-01-01T00:00:00Z'}:{message:'Usuario registrado con éxito'}));});
  await h.submit('login-form-'+course); assert.equal(h.storage[course+'_user_id'],undefined); assert.equal(h.storage[course+'_username'],undefined); assert.equal(h.storage['logueado-'+course],undefined); assert.equal(h.location.href,`/products/curso_${course}/contenido/`);
  await h.submit('register-form'); assert.match(h.alerts.at(-1),/Usuario registrado con éxito/); assert.equal(calls.length,2);
  assert.equal(calls[0][0],'https://api.quynza.co/api/login'); assert.equal(calls[0][1].method,'POST'); assert.deepEqual(JSON.parse(calls[0][1].body),{username:'alice',password:'secret'});
  assert.equal(calls[1][0],'https://api.quynza.co/api/register'); assert.deepEqual(JSON.parse(calls[1][1].body),{code:'test-code',username:'bob',password:'password',course_id:course}); count++;
 }
 const admin=harness('admin',async (url,opts)=>{assert.equal(url,'https://api.quynza.co/api/admin/login');assert.equal(opts.method,'POST');assert.deepEqual(JSON.parse(opts.body),{username:'alice',password:'secret'});return response(200,JSON.stringify({success:true,admin:true,username:'alice',expiresAt:'2030-01-01T00:00:00Z'}));});
 await admin.submit('login-admin-form');assert.equal(admin.storage['logueado-admin'],undefined);assert.equal(admin.storage['admin-username'],undefined);assert.equal(admin.location.href,'/admin/dashboard_admin.html');
 for (const [status,body,pattern] of [[401,{error:'Contraseña incorrecta'},/Compruebe sus datos/],[400,{error:'Código inválido o incompatible'},/código es inválido/],[500,{error:'Supabase secret stack'},/temporalmente/],[503,{error:'secret'},/temporalmente/],[200,'<html>secret</html>',/inesperada/],[200,'{bad',/inesperada/],[200,{},/inesperada/]]) {
  const h=harness('iot',async()=>response(status,typeof body==='string'?body:JSON.stringify(body)));await h.submit(status===400?'register-form':'login-form-iot');assert.match(h.alerts[0],pattern);assert.doesNotMatch(h.alerts[0],/secret|Supabase|html|stack/);assert.equal(h.storage['logueado-iot'],undefined);assert.equal(h.form(status===400?'register-form':'login-form-iot').button.disabled,false);
 }
 for (const c of ['iot','logica','micropython','admin']) {
  let done, n=0; const concurrent=harness(c,()=>{n++;return new Promise(r=>done=r);});
  const id=c==='admin'?'login-admin-form':'login-form-'+c;
  const pending=concurrent.submit(id); assert.equal(concurrent.form(id).button.disabled,true);
  await concurrent.submit(id); assert.equal(n,1); done(response(503,JSON.stringify({error:'secret'})));
  await pending; assert.equal(concurrent.form(id).button.disabled,false);
 }
 const conservative=harness('admin',async()=>response(401,JSON.stringify({error:'Usuario o contrase\u00f1a inv\u00e1lidos'})));
 await conservative.submit('login-admin-form'); assert.match(conservative.errorBox.innerText,/Compruebe sus datos o int/);
 const adminBad=harness('admin',async()=>response(200,JSON.stringify({username:'alice'})));await adminBad.submit('login-admin-form');assert.match(adminBad.errorBox.innerText,/inesperada/);assert.equal(adminBad.storage['logueado-admin'],undefined);
 let h=harness('iot',async()=>{throw Error('secret');});await h.submit('register-form');assert.match(h.alerts[0],/podría haberse creado/);assert.equal(h.form('register-form').button.disabled,false);
 let resolve; let calls=0; h=harness('iot',()=>{calls++;return new Promise(r=>resolve=r);});const first=h.submit('register-form');assert.equal(h.form('register-form').button.disabled,true);await h.submit('register-form');assert.equal(calls,1);resolve(response(200,JSON.stringify({message:'Usuario registrado con éxito'})));await first;assert.equal(h.form('register-form').button.disabled,false);
 let aborted=false;h=harness('iot',(_,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'));})));let result=await h.context.QuynzaAPI.request('/login',{timeout:5});assert.equal(result.type,'timeout');assert.equal(result.status,null);assert.equal(aborted,true);
 aborted=false;h=harness('iot',async (_,opts)=>({status:200,ok:true,text:()=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'));}))}));result=await h.context.QuynzaAPI.request('/login',{timeout:5});assert.equal(result.type,'timeout');assert.equal(result.status,200);assert.equal(aborted,true);
 for (const [path,consumer] of [['products/curso_iot/login.html','login_iot.js'],['products/curso_logica/login.html','login_logica.js'],['products/curso_micropython/login.html','login_micropython.js'],['admin/login_admin.html','login_admin.js']]) {const html=path.startsWith('admin/') ? source(path) : legacyAt9795d83(path);assert.ok(html.indexOf('/js/api_client.js')>=0 && html.indexOf('/js/api_client.js')<html.indexOf(consumer));assert.match(html,/<script src="\/js\/api_client.js" defer><\/script>/);}
 console.log(`Pruebas aisladas aprobadas: ${count} cursos, administrador, errores, plazos, concurrencia, contratos y orden HTML.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
