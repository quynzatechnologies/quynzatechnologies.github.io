(function(window,document){
 'use strict';
 const $=id=>document.getElementById(id), count=n=>Number.isSafeInteger(n)&&n>=0;
 const pct=n=>n===null || (typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100);
 const obj=n=>n && typeof n==='object'&&!Array.isArray(n);
 const number=n=>new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(n);
 const percent=n=>n===null?'No evaluable':number(n)+' %';
 const sum=(o,keys)=>keys.reduce((a,k)=>a+o[k],0);
 function validSection(key,d){
  if(d===null)return true;
  if(!obj(d))return false;
  if(key==='students')return ['registered','enabled','disabled'].every(k=>count(d[k]))&&d.registered===d.enabled+d.disabled;
  if(key==='courses')return ['total','active','draft','archived'].every(k=>count(d[k]))&&d.total===sum(d,['active','draft','archived']);
  if(key==='messages')return ['total','read','unread'].every(k=>count(d[k]))&&d.total===d.read+d.unread;
  if(key==='academic')return ['enrollments','recent_active_students','evaluable_enrollments','completed_enrollments'].every(k=>count(d[k]))&&d.evaluable_enrollments<=d.enrollments&&d.completed_enrollments<=d.evaluable_enrollments&&pct(d.average_progress)&&pct(d.completion_rate)&&(d.evaluable_enrollments===0)===(d.average_progress===null)&&(d.evaluable_enrollments===0)===(d.completion_rate===null);
  if(key==='codes'){
   const ok=x=>obj(x)&&['registered','unused','used'].every(k=>count(x[k]))&&x.registered===x.unused+x.used&&pct(x.utilization)&&(x.registered===0)===(x.utilization===null)&&(x.registered===0||Math.abs(x.utilization-x.used/x.registered*100)<0.000001);
   if(!ok(d)||!Array.isArray(d.products))return false;
   const ids=new Set();for(const p of d.products){if(!ok(p)||typeof p.id!=='string'||!p.id.trim()||ids.has(p.id)||(p.name!==null&&typeof p.name!=='string'))return false;ids.add(p.id);}
   return ['registered','unused','used'].every(k=>d.products.reduce((n,p)=>n+p[k],0)===d[k]);
  }
  return false;
 }
 function valid(d){return obj(d)&&d.version==='1'&&typeof d.generated_at==='string'&&Number.isFinite(Date.parse(d.generated_at))&&d.consistency==='separate_reads_not_snapshot'&&obj(d.sections)&&['students','courses','codes','messages','academic'].every(k=>Object.hasOwn(d.sections,k)&&validSection(k,d.sections[k]));}
 function create(guard){
  let revision=0,busy=false,retired=false,timer;
  const originalBlock=guard.block;
  guard.block=function(...args){retire();return originalBlock.apply(guard,args);};
  function clear(){for(const id of ['overview-cards','overview-academic','overview-products'])$(id).replaceChildren();$('overview-content').hidden=true;$('overview-updated').textContent='Sin actualización.';}
  function retire(){retired=true;++revision;clearTimeout(timer);clear();$('overview-status').textContent='';for(const id of ['admin-name','usuario-admin']){const el=$(id);if(el)el.textContent='';}}
  function schedule(identity){clearTimeout(timer);const remaining=Date.parse(identity.expiresAt)-Date.now();if(!Number.isFinite(remaining)||remaining<=0){guard.isAuthorized();retire();return;}timer=setTimeout(()=>guard.isAuthorized()?schedule(identity):retire(),Math.min(remaining,2147483647));}
  function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
  function card(title,href,value,lines){const a=element('a',undefined,'overview-card');a.href=href;a.append(element('h3',title),element('strong',value));for(const line of lines)a.append(element('p',line));a.append(element('span','Abrir sección →','admin-card__link'));$('overview-cards').append(a);}
  function render(d){
   const s=d.sections,unavailable=['Datos no disponibles.'];
   card('Estudiantes','/admin/students_admin.html',s.students?number(s.students.registered):'No disponible',s.students?['Habilitadas: '+number(s.students.enabled),'Deshabilitadas: '+number(s.students.disabled)]:unavailable);
   card('Cursos','/admin/courses_admin.html',s.courses?number(s.courses.total):'No disponible',s.courses?['Activos: '+number(s.courses.active),'Borradores: '+number(s.courses.draft),'Archivados: '+number(s.courses.archived)]:unavailable);
   card('Códigos','/admin/codes_admin.html',s.codes?number(s.codes.registered):'No disponible',s.codes?['Disponibles: '+number(s.codes.unused),'Utilizados: '+number(s.codes.used),'Utilización: '+percent(s.codes.utilization)]:unavailable);
   card('Mensajes','/admin/messages_admin.html',s.messages?number(s.messages.total):'No disponible',s.messages?['Leídos: '+number(s.messages.read),'Pendientes: '+number(s.messages.unread)]:unavailable);
   if(s.academic){const a=s.academic;for(const [label,value] of [['Matrículas totales',number(a.enrollments)],['Estudiantes activos · 30 días',number(a.recent_active_students)],['Avance promedio',percent(a.average_progress)],['Matrículas completadas',number(a.completed_enrollments)],['Finalización',percent(a.completion_rate)],['Matrículas evaluables',number(a.evaluable_enrollments)]]){const box=element('div');box.append(element('span',label),element('strong',value));$('overview-academic').append(box);}} else $('overview-academic').append(element('p','Datos académicos no disponibles.'));
   if(!s.codes)$('overview-products').append(element('p','Datos de productos no disponibles.'));
   else if(!s.codes.products.length)$('overview-products').append(element('p','No hay productos registrados.'));
   else for(const p of s.codes.products){const row=element('div',undefined,'overview-product');const title=p.id+(p.name?' · '+p.name:'');row.append(element('strong',title),element('p',`Registrados: ${number(p.registered)} · Disponibles: ${number(p.unused)} · Utilizados: ${number(p.used)} · Utilización: ${percent(p.utilization)}`));if(p.utilization!==null){const bar=element('progress');bar.max=100;bar.value=p.utilization;bar.setAttribute('aria-label','Utilización de códigos de '+title);row.append(bar);}$('overview-products').append(row);}
   $('overview-updated').textContent='Actualizado: '+new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota'}).format(new Date(d.generated_at))+' (Bogotá).';$('overview-content').hidden=false;
   $('overview-status').textContent=Object.values(s).some(v=>v===null)?'Algunos datos no están disponibles. Intente actualizar.':'';
  }
  async function load(){if(busy||retired)return;const identity=guard.identity();if(!identity||!guard.isAuthorized())return retire();schedule(identity);if(retired)return;busy=true;const current=++revision;$('overview-refresh').disabled=true;clear();$('overview-status').textContent='Cargando resumen…';let r;try{r=await guard.request('/admin/stats?view=overview-v1');}catch{r={ok:false};}busy=false;if(current!==revision)return;$('overview-refresh').disabled=false;if(!guard.isAuthorized()||guard.identity()!==identity)return retire();if(!r?.ok||r.status!==200||!valid(r.data?.data)){$('overview-status').textContent='No se pudo cargar el resumen. Intente actualizar.';return;}render(r.data.data);}
  $('overview-refresh').addEventListener('click',load);window.addEventListener('storage',e=>{if(e.key==='quynza-session-generation-admin'||e.key==='quynza-logout-blocked-admin')retire();});window.addEventListener('pagehide',retire);return {load,retire};
 }
 window.QuynzaAdminOverview={valid,validSection,create};
 document.addEventListener('DOMContentLoaded',async()=>{const session=await window.QuynzaAuthGuard.ready();if(!window.QuynzaAuthGuard.isAuthorized())return;for(const id of ['admin-name','usuario-admin']){const el=$(id);if(el)el.textContent=session.user.username;}create(window.QuynzaAuthGuard).load();});
})(window,document);
