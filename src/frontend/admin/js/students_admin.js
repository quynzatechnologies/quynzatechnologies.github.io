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
  const shortDate = x => x === null ? 'Sin visita registrada' : new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeZone:'America/Bogota'}).format(new Date(x));
  const format = x => x === null ? 'No evaluable' : new Intl.NumberFormat('es-CO',{maximumFractionDigits:1}).format(x) + ' %';
  function validStudent(s) {
    return s && id(s.id) && typeof s.username === 'string' && !!s.username.trim() && date(s.registered_at) && s.registered_at !== null && typeof s.enabled === 'boolean' && typeof s.version === 'string' && /^\d+$/.test(s.version) && pct(s.average_progress) && date(s.last_activity) && Array.isArray(s.courses) && s.courses.every(c => c && typeof c.course_id === 'string' && c.course_id && Object.hasOwn(status,c.course_status) && count(c.enabled_lessons) && (c.completed_lessons === null || (count(c.completed_lessons) && c.completed_lessons <= c.enabled_lessons)) && pct(c.progress) && Object.hasOwn(states,c.enrollment_state) && date(c.last_activity) && ((c.enrollment_state === 'not_evaluable') === (c.progress === null)) && ((c.progress === null) === (c.completed_lessons === null)));
  }
  function validList(d, page) { return d && d.totals && ['registered','enabled','disabled'].every(k=>count(d.totals[k])) && d.totals.enabled+d.totals.disabled===d.totals.registered && count(d.total) && d.total<=d.totals.registered && d.page===page && d.limit===20 && Array.isArray(d.items) && d.items.length<=20 && d.items.every(validStudent) && Array.isArray(d.course_ids) && d.course_ids.every(x=>typeof x==='string' && !!x) && d.consistency==='separate_reads_not_snapshot'; }
  function cell(row, value) { const td=document.createElement('td'); td.textContent=String(value); row.appendChild(td); }
  function badge(enabled) { const el=document.createElement('span'); el.className='student-state student-state--'+(enabled?'enabled':'disabled'); el.textContent=enabled?'Habilitada':'Deshabilitada'; return el; }
  function progress(value) {
    const wrap=document.createElement('div'); wrap.className='student-progress'+(value===null?' student-progress--unavailable':'');
    const label=document.createElement('span'); label.textContent=format(value);
    if (value!==null) { const bar=document.createElement('span'), fill=document.createElement('span'); bar.className='analytics-bar'; bar.setAttribute('aria-hidden','true'); fill.style.width=value+'%'; bar.appendChild(fill); wrap.appendChild(bar); }
    wrap.appendChild(label); return wrap;
  }
  function nodeCell(row, node) { const td=document.createElement('td'); td.appendChild(node); row.appendChild(td); }
  function create(guard) {
    let generation=0, page=1, current=null, busy=false, timer, names=new Map();
    const courseName = courseId => names.get(courseId) || courseId;
    const dialog=$('student-confirm-dialog');
    const authorized = identity => guard.isAuthorized() && guard.identity()===identity;
    function retire() { ++generation; clearTimeout(timer); current=null; names.clear(); if (dialog.open) dialog.close(); $('students-list').hidden=true; $('student-profile').hidden=true; }
    function schedule(identity) { clearTimeout(timer); const remaining=Date.parse(identity.expiresAt)-Date.now(); if (Number.isFinite(remaining)) timer=setTimeout(()=>{if (authorized(identity)) schedule(identity); else retire();},Math.min(2147483647,Math.max(0,remaining))); }
    async function request(path,options) { try { return await guard.request(path,options); } catch (_) { return {ok:false}; } }
    function renderList(d) {
      $('students-totals').replaceChildren();
      for (const [label,value] of [['Registrados',d.totals.registered],['Habilitados',d.totals.enabled],['Deshabilitados',d.totals.disabled]]) { const card=document.createElement('div'), name=document.createElement('span'), n=document.createElement('strong'); card.className='analytics-kpi'; name.textContent=label; n.textContent=String(value); card.append(name,n); $('students-totals').append(card); }
      const select=$('students-course'), choice=select.value; select.replaceChildren();
      for (const [value,label] of [['','Todos los cursos'],...d.course_ids.map(c=>[c,courseName(c)])]) { const o=document.createElement('option'); o.value=value; o.textContent=label; select.append(o); } select.value=choice;
      const body=$('students-rows'); body.replaceChildren();
      for (const s of d.items) { const row=document.createElement('tr'); cell(row,s.username); cell(row,shortDate(s.registered_at)); nodeCell(row,badge(s.enabled)); cell(row,s.courses.length?s.courses.map(c=>courseName(c.course_id)).join(', '):'Sin cursos'); nodeCell(row,progress(s.average_progress)); cell(row,shortDate(s.last_activity)); const td=document.createElement('td'), button=document.createElement('button'); button.type='button'; button.className='admin-button'; button.textContent='Ver perfil'; button.addEventListener('click',()=>profile(s.id)); td.append(button); row.append(td); body.append(row); }
      $('students-empty').hidden=!!d.items.length; $('students-page').textContent=`Página ${page} · ${d.total} resultados`; $('students-prev').disabled=page===1; $('students-next').disabled=page*20>=d.total;
    }
    async function list() {
      if (busy) return;
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      schedule(identity); const seq=++generation;
      $('student-profile').hidden=true; $('students-list').hidden=true; $('students-status').textContent='Cargando estudiantes…';
      $('students-totals').replaceChildren(); $('students-rows').replaceChildren(); $('students-page').textContent=''; $('students-prev').disabled=true; $('students-next').disabled=true; $('students-empty').hidden=true;
      const q=new URLSearchParams({view:'students-v1',action:'list',page:String(page),limit:'20',search:$('students-search').value,course:$('students-course').value,status:$('students-account').value});
      const [r,catalog]=await Promise.all([request('/admin/stats?'+q),request('/admin/courses?action=list')]);
      if (seq!==generation) return; if (!authorized(identity)) return retire();
      if (!r.ok || r.status!==200 || !validList(r.data?.data,page)) { $('students-status').textContent='No se pudo cargar el listado. Actualice para intentarlo de nuevo.'; $('students-list').hidden=false; return; }
      if (catalog.ok && catalog.status===200 && Array.isArray(catalog.data?.data)) {
        const next=new Map();
        for (const row of catalog.data.data) { const j=row?.json_data, title=j?.titulo || j?.title || j?.curso?.titulo || j?.curso?.title; if (typeof row?.course_id==='string' && typeof title==='string' && title.trim()) next.set(row.course_id,title); }
        names=next;
      } else names=new Map();
      const d=r.data.data; renderList(d);
      $('students-status').textContent=''; $('students-list').hidden=false;
    }
    async function profile(studentId, notice='') {
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      schedule(identity); const seq=++generation; current=null;
      $('students-list').hidden=true; $('student-profile').hidden=true; $('students-status').textContent='Cargando perfil…';
      const r=await request('/admin/stats?'+new URLSearchParams({view:'students-v1',action:'profile',id:studentId}));
      if (seq!==generation) return; if (!authorized(identity)) return retire();
      if (!r.ok || r.status!==200 || !validStudent(r.data?.data) || r.data.data.id!==studentId) { $('students-status').textContent=(notice ? notice+' ' : '')+'No se pudo cargar el perfil. Actualice el listado antes de actuar.'; $('students-totals').replaceChildren(); $('students-rows').replaceChildren(); $('students-page').textContent=''; $('students-prev').disabled=true; $('students-next').disabled=true; $('students-empty').hidden=true; $('students-list').hidden=false; if (!busy) $('students-search').focus(); return; }
      current=r.data.data; $('student-name').textContent=current.username; const info=$('student-info'); info.replaceChildren();
      for (const [label,value] of [['Estado',current.enabled?'Habilitada':'Deshabilitada'],['Registro',when(current.registered_at)],['Última visita registrada',when(current.last_activity)],['Avance promedio evaluable',format(current.average_progress)]]) { const group=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd'); dt.textContent=label; if (label==='Estado') dd.appendChild(badge(current.enabled)); else if (label==='Avance promedio evaluable') dd.appendChild(progress(current.average_progress)); else dd.textContent=value; group.append(dt,dd); info.append(group); }
      const body=$('student-courses'); body.replaceChildren();
      for (const c of current.courses) { const row=document.createElement('tr'); [courseName(c.course_id),status[c.course_status],c.enabled_lessons,c.completed_lessons===null?'No evaluable':c.completed_lessons].forEach(v=>cell(row,v)); nodeCell(row,progress(c.progress)); [states[c.enrollment_state],when(c.last_activity)].forEach(v=>cell(row,v)); body.append(row); }
      $('student-no-courses').hidden=!!current.courses.length; $('student-change').textContent=current.enabled?'Deshabilitar cuenta':'Rehabilitar cuenta'; $('student-change').className='admin-button student-action--'+(current.enabled?'disable':'enable'); $('students-status').textContent=notice; $('student-profile').hidden=false;
    }
    function openConfirmation() {
      if (busy || !current || dialog.open) return;
      if (!guard.identity() || !guard.isAuthorized()) return retire();
      const enable=!current.enabled;
      $('student-confirm-title').textContent=(enable?'Rehabilitar cuenta de ':'Deshabilitar cuenta de ')+current.username;
      $('student-confirm-description').textContent=enable?'El estudiante tendrá que iniciar sesión de nuevo; las sesiones revocadas no se restauran. Sus derechos y progreso se conservan.':'Se revocarán sus sesiones y no podrá acceder, registrar progreso ni activar productos. Sus derechos y progreso se conservan.';
      $('student-confirm-submit').textContent=enable?'Rehabilitar cuenta':'Deshabilitar cuenta';
      $('student-confirm-submit').className='admin-button student-action--'+(enable?'enable':'disable');
      dialog.showModal(); $('student-confirm-cancel').focus();
    }
    function closeConfirmation() { if (dialog.open) dialog.close(); }
    dialog.addEventListener('close',()=>{ if (!busy && current && authorized(guard.identity())) $('student-change').focus(); });
    async function change() {
      if (busy || !current || !dialog.open) return;
      const identity=guard.identity(); if (!identity || !guard.isAuthorized()) return retire();
      const s=current, enabled=!s.enabled, seq=++generation;
      busy=true; $('student-change').disabled=true; $('student-back').disabled=true; $('student-confirm-submit').disabled=true; closeConfirmation();
      $('students-status').textContent='Actualizando cuenta…';
      const r=await request('/admin/stats?view=students-v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id,version:s.version,enabled})});
      if (seq!==generation || !authorized(identity)) { busy=false; $('student-change').disabled=false; $('student-back').disabled=false; $('student-confirm-submit').disabled=false; if (seq===generation) retire(); return; }
      const ok=r.ok && r.status===200 && r.data?.data?.id===s.id && r.data.data.enabled===enabled && typeof r.data.data.version==='string' && /^\d+$/.test(r.data.data.version);
      await profile(s.id,ok?'Estado actualizado.':r.status===409?'La cuenta cambió. Revise el estado antes de volver a actuar.':'No se confirmó el cambio. Consulte el estado antes de volver a actuar.');
      busy=false; $('student-change').disabled=false; $('student-back').disabled=false; $('student-confirm-submit').disabled=false;
      if (authorized(identity)) { if (current) $('student-change').focus(); else if (!$('students-list').hidden) $('students-search').focus(); }
    }
    $('students-filters').addEventListener('submit',e=>{e.preventDefault();page=1;list();}); $('students-prev').addEventListener('click',()=>{if(page>1){page--;list();}}); $('students-next').addEventListener('click',()=>{page++;list();}); $('student-back').addEventListener('click',list); $('student-change').addEventListener('click',openConfirmation); $('student-confirm-cancel').addEventListener('click',closeConfirmation); $('student-confirm-submit').addEventListener('click',change);
    window.addEventListener('storage',e=>{if(e.key==='quynza-session-generation-admin'||e.key==='quynza-logout-blocked-admin')retire();}); window.addEventListener('pagehide',retire);
    return {list,retire};
  }
  window.QuynzaStudents = {validStudent,validList,create};
  document.addEventListener('DOMContentLoaded',async()=>{await window.QuynzaAuthGuard.ready(); if(window.QuynzaAuthGuard.isAuthorized())create(window.QuynzaAuthGuard).list();});
})(window,document);
