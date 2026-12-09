(function (window, document) {
  'use strict';
  const $ = id => document.getElementById(id);
  const id = x => typeof x === 'string' && /^[1-9]\d*$/.test(x);
  const count = x => Number.isSafeInteger(x) && x >= 0;
  const pct = x => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100);
  const date = x => x === null || (typeof x === 'string' && Number.isFinite(Date.parse(x)));
  const states = {not_started:'Sin iniciar',in_progress:'En progreso',completed:'Completada',not_evaluable:'No evaluable'};
  const status = {active:'Activo',draft:'Borrador',archived:'Archivado'};
  const when = x => x === null ? 'Sin visita registrada' : new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota'}).format(new Date(x)) + ' (Bogotá)';
  const format = x => x === null ? 'No evaluable' : new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(x) + ' %';
  function validStudent(s) {
    return s && id(s.id) && typeof s.username === 'string' && !!s.username.trim() && date(s.registered_at) && s.registered_at !== null && typeof s.enabled === 'boolean' && typeof s.version === 'string' && /^\d+$/.test(s.version) && pct(s.average_progress) && date(s.last_activity) && Array.isArray(s.courses) && s.courses.every(c => c && typeof c.course_id === 'string' && c.course_id && Object.hasOwn(status,c.course_status) && count(c.enabled_lessons) && (c.completed_lessons === null || (count(c.completed_lessons) && c.completed_lessons <= c.enabled_lessons)) && pct(c.progress) && Object.hasOwn(states,c.enrollment_state) && date(c.last_activity) && ((c.enrollment_state === 'not_evaluable') === (c.progress === null)) && ((c.progress === null) === (c.completed_lessons === null)));
  }
  function validList(d, page) { return d && d.totals && ['registered','enabled','disabled'].every(k=>count(d.totals[k])) && d.totals.enabled+d.totals.disabled===d.totals.registered && count(d.total) && d.total<=d.totals.registered && d.page===page && d.limit===20 && Array.isArray(d.items) && d.items.length<=20 && d.items.every(validStudent) && Array.isArray(d.course_ids) && d.course_ids.every(x=>typeof x==='string' && !!x) && d.consistency==='separate_reads_not_snapshot'; }
  function cell(row, value) { const td=document.createElement('td'); td.textContent=String(value); row.appendChild(td); }
  function create(guard) {
    let generation=0, page=1, current=null, busy=false, timer;
    const authorized = identity => guard.isAuthorized() && guard.identity()===identity;
    function retire() { ++generation; clearTimeout(timer); current=null; $('students-list').hidden=true; $('student-profile').hidden=true; }
    function schedule(identity) { clearTimeout(timer); const remaining=Date.parse(identity.expiresAt)-Date.now(); if (Number.isFinite(remaining)) timer=setTimeout(retire,Math.max(0,remaining)); }
    async function request(path,options) { try { return await guard.request(path,options); } catch (_) { return {ok:false}; } }
    async function list() {
      if (busy) return;
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      schedule(identity); const seq=++generation;
      $('student-profile').hidden=true; $('students-list').hidden=true; $('students-status').textContent='Cargando estudiantes…';
      $('students-totals').replaceChildren(); $('students-rows').replaceChildren(); $('students-page').textContent=''; $('students-prev').disabled=true; $('students-next').disabled=true; $('students-empty').hidden=true;
      const q=new URLSearchParams({view:'students-v1',action:'list',page:String(page),limit:'20',search:$('students-search').value,course:$('students-course').value,status:$('students-account').value});
      const r=await request('/admin/stats?'+q);
      if (seq!==generation) return; if (!authorized(identity)) return retire();
      if (!r.ok || r.status!==200 || !validList(r.data?.data,page)) { $('students-status').textContent='No se pudo cargar el listado. Actualice para intentarlo de nuevo.'; $('students-list').hidden=false; return; }
      const d=r.data.data; $('students-totals').replaceChildren();
      for (const [label,value] of [['Registrados',d.totals.registered],['Habilitados',d.totals.enabled],['Deshabilitados',d.totals.disabled]]) { const card=document.createElement('div'), name=document.createElement('span'), n=document.createElement('strong'); card.className='analytics-kpi'; name.textContent=label; n.textContent=String(value); card.append(name,n); $('students-totals').append(card); }
      const select=$('students-course'), choice=select.value; select.replaceChildren();
      for (const [value,label] of [['','Todos los cursos'],...d.course_ids.map(c=>[c,c])]) { const o=document.createElement('option'); o.value=value; o.textContent=label; select.append(o); } select.value=choice;
      const body=$('students-rows'); body.replaceChildren();
      for (const s of d.items) { const row=document.createElement('tr'); [s.username,when(s.registered_at),s.enabled?'Habilitada':'Deshabilitada',s.courses.length?s.courses.map(c=>c.course_id).join(', '):'Sin cursos',format(s.average_progress),when(s.last_activity)].forEach(v=>cell(row,v)); const td=document.createElement('td'), button=document.createElement('button'); button.type='button'; button.className='admin-button'; button.textContent='Ver perfil'; button.addEventListener('click',()=>profile(s.id)); td.append(button); row.append(td); body.append(row); }
      $('students-empty').hidden=!!d.items.length; $('students-page').textContent=`Página ${page} · ${d.total} resultados`; $('students-prev').disabled=page===1; $('students-next').disabled=page*20>=d.total;
      $('students-status').textContent=''; $('students-list').hidden=false;
    }
    async function profile(studentId, notice='') {
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      schedule(identity); const seq=++generation;
      $('students-list').hidden=true; $('student-profile').hidden=true; $('students-status').textContent='Cargando perfil…';
      const r=await request('/admin/stats?'+new URLSearchParams({view:'students-v1',action:'profile',id:studentId}));
      if (seq!==generation) return; if (!authorized(identity)) return retire();
      if (!r.ok || r.status!==200 || !validStudent(r.data?.data) || r.data.data.id!==studentId) { $('students-status').textContent='No se pudo cargar el perfil. Vuelva al listado y actualice.'; $('students-list').hidden=false; return; }
      current=r.data.data; $('student-name').textContent=current.username; const info=$('student-info'); info.replaceChildren();
      for (const [label,value] of [['Estado',current.enabled?'Habilitada':'Deshabilitada'],['Registro',when(current.registered_at)],['Última visita registrada',when(current.last_activity)],['Avance promedio evaluable',format(current.average_progress)]]) { const dt=document.createElement('dt'),dd=document.createElement('dd'); dt.textContent=label; dd.textContent=value; info.append(dt,dd); }
      const body=$('student-courses'); body.replaceChildren();
      for (const c of current.courses) { const row=document.createElement('tr'); [c.course_id,status[c.course_status],c.enabled_lessons,c.completed_lessons===null?'No evaluable':c.completed_lessons,format(c.progress),states[c.enrollment_state],when(c.last_activity)].forEach(v=>cell(row,v)); body.append(row); }
      $('student-no-courses').hidden=!!current.courses.length; $('student-change').textContent=current.enabled?'Deshabilitar cuenta':'Rehabilitar cuenta'; $('students-status').textContent=notice; $('student-profile').hidden=false;
    }
    async function change() {
      if (busy || !current) return;
      const s=current, enabled=!s.enabled, msg=enabled?'¿Rehabilitar esta cuenta? El estudiante tendrá que iniciar sesión de nuevo; las sesiones revocadas no se restauran.':'¿Deshabilitar esta cuenta? Se revocarán sus sesiones y no podrá acceder ni registrar progreso o activar productos. Sus derechos y progreso se conservan.';
      if (!window.confirm(msg)) return;
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      busy=true; $('student-change').disabled=true; $('student-back').disabled=true; ++generation; $('students-status').textContent='Actualizando cuenta…';
      const r=await request('/admin/stats?view=students-v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id,version:s.version,enabled})});
      busy=false; $('student-change').disabled=false; $('student-back').disabled=false;
      if (!authorized(identity)) return retire();
      const ok=r.ok && r.status===200 && r.data?.data?.id===s.id && r.data.data.enabled===enabled && typeof r.data.data.version==='string' && /^\d+$/.test(r.data.data.version);
      await profile(s.id,ok?'Estado actualizado.':r.status===409?'La cuenta cambió. Revise el estado antes de volver a actuar.':'No se confirmó el cambio. Consulte el estado antes de volver a actuar.');
    }
    $('students-filters').addEventListener('submit',e=>{e.preventDefault();page=1;list();}); $('students-prev').addEventListener('click',()=>{if(page>1){page--;list();}}); $('students-next').addEventListener('click',()=>{page++;list();}); $('student-back').addEventListener('click',list); $('student-change').addEventListener('click',change);
    window.addEventListener('storage',e=>{if(e.key==='quynza-session-generation-admin'||e.key==='quynza-logout-blocked-admin')retire();}); window.addEventListener('pagehide',retire);
    return {list,retire};
  }
  window.QuynzaStudents = {validStudent,validList,create};
  document.addEventListener('DOMContentLoaded',async()=>{await window.QuynzaAuthGuard.ready(); if(window.QuynzaAuthGuard.isAuthorized())create(window.QuynzaAuthGuard).list();});
})(window,document);
