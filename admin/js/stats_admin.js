(function (window, document) {
  'use strict';
  const filterable = new Set(['iot', 'logica', 'micropython']); // Parámetros admitidos por academic-v1, no catálogo.
  const stateNames = {not_started:'Sin iniciar', in_progress:'En progreso', completed:'Completadas', not_evaluable:'No evaluables'};
  const $ = id => document.getElementById(id);
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const percent = n => n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100);
  const date = n => n === null || (typeof n === 'string' && Number.isFinite(Date.parse(n)));
  const text = n => typeof n === 'string' && !!n.trim();
  const object = n => n && typeof n === 'object' && !Array.isArray(n);
  const fmt = n => n === null ? 'No disponible' : new Intl.NumberFormat('es-CO', {maximumFractionDigits:1}).format(n) + ' %';
  const when = n => n === null ? 'Sin visita registrada' : new Intl.DateTimeFormat('es-CO', {dateStyle:'medium', timeStyle:'short', timeZone:'America/Bogota'}).format(new Date(n)) + ' (Bogotá)';
  function valid(data, course, period) {
    if (!object(data) || data.version !== '1' || data.availability !== 'available' || !object(data.metadata) || !object(data.summary) || !Array.isArray(data.courses)) return false;
    const m = data.metadata, s = data.summary;
    if (!date(m.generated_at) || m.generated_at === null || !date(m.period_start) || m.period_start === null || !date(m.period_end) || m.period_end === null || m.period_days !== period || m.course_filter !== (course || null) || m.timezone !== 'America/Bogota' || m.consistency !== 'separate_reads_not_snapshot') return false;
    if (!['student_accounts','students_with_rights','enrollments','active_course_enrollments','evaluable_enrollments','recent_active_students'].every(k => count(s[k])) || !percent(s.average_progress) || !percent(s.completion_rate) || s.students_with_rights > s.student_accounts || s.students_with_rights > s.enrollments || s.recent_active_students > s.students_with_rights || s.active_course_enrollments > s.enrollments || s.evaluable_enrollments > s.active_course_enrollments || (s.evaluable_enrollments === 0) !== (s.average_progress === null) || (s.evaluable_enrollments === 0) !== (s.completion_rate === null)) return false;
    const ids = new Set();
    const validCourses = data.courses.every(c => {
      if (!object(c) || !text(c.course_id) || ids.has(c.course_id) || !['active','draft','archived'].includes(c.status) || typeof c.evaluable !== 'boolean' || !count(c.enrolled) || !count(c.enabled_lessons) || !object(c.states) || !Object.keys(stateNames).every(k => count(c.states[k])) || Object.keys(stateNames).reduce((n,k) => n + c.states[k],0) !== c.enrolled || !percent(c.average_progress) || !percent(c.completion_rate) || !date(c.last_activity) || !Array.isArray(c.lessons) || !Array.isArray(c.modules) || (course && c.course_id !== course)) return false;
      if ((!c.evaluable && (c.states.not_evaluable !== c.enrolled || c.average_progress !== null || c.completion_rate !== null)) || (c.evaluable && (c.status !== 'active' || !c.enabled_lessons || c.states.not_evaluable !== 0))) return false;
      ids.add(c.course_id);
      return c.lessons.every(l => object(l) && text(l.id) && text(l.title) && text(l.file) && Array.isArray(l.ancestors) && l.ancestors.every(text) && count(l.enrolled) && ['visitors','completed','visited_not_completed'].every(k => l[k] === null || count(l[k])) && percent(l.reach_rate) && percent(l.completion_among_visitors)) &&
        c.modules.every(l => object(l) && text(l.id) && text(l.title) && count(l.enabled_lessons) && count(l.enrolled) && ['lesson_enrollments','visits','completions'].every(k => l[k] === null || count(l[k])) && percent(l.reach_rate) && percent(l.completion_among_visitors));
    });
    return validCourses && (!course || data.courses.length === 1) && data.courses.reduce((n,c) => n + c.enrolled,0) === s.enrollments && data.courses.reduce((n,c) => n + c.enrolled - c.states.not_evaluable,0) === s.evaluable_enrollments;
  }
  function cell(row, value, heading) { const el = document.createElement(heading ? 'th' : 'td'); if (heading) el.scope = 'row'; el.textContent = value; row.appendChild(el); }
  function option(select, value, label) { const el = document.createElement('option'); el.value = value; el.textContent = label; select.appendChild(el); }
  function create(guard) {
    let revision = 0, data = null, catalog = new Map(), names = new Map(), expiryTimer, curriculumPage = 1;
    const courseName = id => names.get(id) || id;
    const originalBlock = guard.block;
    guard.block = function (...args) { retire(); return originalBlock.apply(guard,args); };
    function scheduleExpiry(identity) {
      clearTimeout(expiryTimer);
      const remaining = Date.parse(identity.expiresAt) - Date.now();
      if (remaining <= 0) { guard.isAuthorized(); retire(); return; }
      expiryTimer = setTimeout(() => { if (guard.isAuthorized()) scheduleExpiry(identity); else retire(); }, Math.min(remaining, 2147483647));
    }
    function clear() {
      data = null; $('stats-content').hidden = true;
      for (const id of ['analytics-summary','analytics-states','analytics-stacked','analytics-courses','curriculum-head','curriculum-body','analytics-comparison','curriculum-comparison']) $(id).replaceChildren();
      $('analytics-reference').textContent = ''; $('analytics-activity').textContent = ''; $('curriculum-description').textContent = '';
    }
    function retire() { clearTimeout(expiryTimer); ++revision; clear(); catalog.clear(); names.clear(); $('filter-course').replaceChildren(); option($('filter-course'), '', 'Todos los cursos'); $('curriculum-course').replaceChildren(); }
    function populate() {
      const select = $('filter-course'), selected = select.value;
      select.replaceChildren(); option(select, '', 'Todos los cursos');
      for (const [id] of catalog) if (filterable.has(id)) option(select,id,courseName(id));
      select.value = selected;
      const cs = $('curriculum-course'), current = cs.value;
      cs.replaceChildren(); for (const c of data.courses) option(cs,c.course_id,courseName(c.course_id));
      if (data.courses.some(c => c.course_id === current)) cs.value = current;
    }
    function renderCurriculum() {
      if (!data || !guard.isAuthorized()) { clear(); return; }
      const c = data.courses.find(item => item.course_id === $('curriculum-course').value);
      const modules = $('curriculum-view').value === 'modules';
      const head = $('curriculum-head'), body = $('curriculum-body'); head.replaceChildren(); body.replaceChildren();
      const labels = modules ? ['Módulo','Lecciones habilitadas','Matrículas','Pares elegibles','Visitas (pares)','Finalizaciones (pares)','Alcance','Finalización entre visitantes'] : ['Lección','Matrículas con derecho','Visitantes','Finalizaciones','Visitantes sin completar','Alcance','Finalización entre visitantes'];
      const hr = document.createElement('tr'); for (const label of labels) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; hr.appendChild(th); } head.appendChild(hr);
      $('curriculum-caption').textContent = modules ? 'Indicadores por módulo (pares matrícula-lección)' : 'Indicadores por lección (estudiantes con derecho)';
      $('curriculum-description').textContent = c ? (c.evaluable ? 'Curso evaluable: ' + courseName(c.course_id) : 'Curso no evaluable: ' + courseName(c.course_id) + '. Los indicadores de contenido no están disponibles.') : 'Seleccione un curso.';
      const term = $('curriculum-search').value.trim().toLocaleLowerCase('es'), sort = $('curriculum-sort').value;
      const rows = c ? c[modules ? 'modules' : 'lessons'].filter(l => l.title.toLocaleLowerCase('es').includes(term)) : [];
      rows.sort((a,b) => { if (sort === 'title' || !c.evaluable) return a.title.localeCompare(b.title,'es'); const key = sort === 'visitors' && modules ? 'visits' : sort; const x = a[key], y = b[key]; if (x === null) return y === null ? a.title.localeCompare(b.title,'es') : 1; if (y === null) return -1; return (sort === 'visitors' ? y-x : x-y) || a.title.localeCompare(b.title,'es'); });
      const limit = Number($('curriculum-limit').value), pages = Math.max(1,Math.ceil(rows.length / limit));
      curriculumPage = Math.min(curriculumPage,pages);
      const start = (curriculumPage - 1) * limit, visible = rows.slice(start,start + limit);
      $('curriculum-page').textContent = `Página ${curriculumPage} de ${pages} · ${rows.length ? start + 1 : 0}–${Math.min(start + limit,rows.length)} de ${rows.length} resultados`;
      $('curriculum-prev').disabled = curriculumPage === 1;
      $('curriculum-next').disabled = curriculumPage === pages;
      $('curriculum-comparison').replaceChildren();
      for (const l of visible) {
        const panel = document.createElement('div'); panel.className = 'analytics-comparison-row';
        const title = document.createElement('strong'); title.textContent = l.title; panel.appendChild(title);
        const population = document.createElement('span'); population.textContent = modules ? 'Pares elegibles: ' + (l.lesson_enrollments ?? 'No evaluable') + ' · Visitas: ' + (l.visits ?? 'No evaluable') : 'Población elegible: ' + l.enrolled + ' · Visitantes: ' + (l.visitors ?? 'No evaluable'); panel.appendChild(population);
        metric(panel,'Alcance',c.evaluable ? l.reach_rate : null,'reach'); metric(panel,'Finalización entre visitantes',c.evaluable ? l.completion_among_visitors : null,'completion'); $('curriculum-comparison').appendChild(panel);
      }
      for (const l of visible) { const tr = document.createElement('tr'); const values = modules ? [l.title,l.enabled_lessons,l.enrolled,l.lesson_enrollments,l.visits,l.completions,fmt(l.reach_rate),fmt(l.completion_among_visitors)] : [l.title,l.enrolled,l.visitors,l.completed,l.visited_not_completed,fmt(l.reach_rate),fmt(l.completion_among_visitors)]; values.forEach((v,i) => cell(tr,v === null ? 'No evaluable' : String(v),i === 0)); body.appendChild(tr); }
      $('curriculum-empty').hidden = rows.length > 0;
    }
    function metric(parent, label, value, kind) {
      const row = document.createElement('div'), title = document.createElement('span'), bar = document.createElement('span'), fill = document.createElement('span'), number = document.createElement('strong');
      row.className = 'analytics-metric analytics-metric--' + kind; title.textContent = label; number.textContent = fmt(value);
      if (value !== null) { bar.className = 'analytics-bar'; bar.setAttribute('aria-hidden','true'); fill.style.width = value + '%'; bar.appendChild(fill); }
      row.append(title,bar,number); parent.appendChild(row);
    }
    function csvValue(value) {
      let str = value === null || value === undefined ? '' : String(value);
      if (/^[\s]*[=+@\-\t\r]/.test(str)) str = "'" + str;
      return '"' + str.replace(/"/g,'""') + '"';
    }
    function exportCsv() {
      if (!data || !guard.isAuthorized()) return;
      const selected = data.courses.find(c => c.course_id === $('curriculum-course').value), modules = $('curriculum-view').value === 'modules';
      const term = $('curriculum-search').value.trim().toLocaleLowerCase('es');
      const rows = [['Tipo','Curso','Contenido','Estado','Población elegible','Visitantes o visitas','Avance promedio (%)','Finalización de curso (%)','Alcance (%)','Finalización entre visitantes (%)']];
      for (const c of data.courses) rows.push(['Curso',courseName(c.course_id),'',c.status,c.evaluable ? c.enrolled : null,null,c.average_progress,c.completion_rate,null,null]);
      if (selected) for (const item of selected[modules ? 'modules' : 'lessons'].filter(l => l.title.toLocaleLowerCase('es').includes(term))) rows.push([modules ? 'Módulo' : 'Lección',courseName(selected.course_id),item.title,selected.evaluable ? 'Evaluable' : 'No evaluable',modules ? item.lesson_enrollments : item.enrolled,modules ? item.visits : item.visitors,null,null,item.reach_rate,item.completion_among_visitors]);
      const blob = new Blob(['\ufeff' + rows.map(row => row.map(csvValue).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}), url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'analitica-academica.csv'; link.click(); URL.revokeObjectURL(url);
    }
    function render() {
      const s = data.summary;
      $('analytics-reference').textContent = 'Datos generados: ' + when(data.metadata.generated_at) + '. Periodo de actividad: ' + when(data.metadata.period_start) + ' a ' + when(data.metadata.period_end) + '.';
      const kpis = [['Estudiantes registrados · global',s.student_accounts],['Estudiantes con derechos · únicos',s.students_with_rights],['Matrículas académicas',s.enrollments],['Matrículas en cursos activos',s.active_course_enrollments],['Estudiantes activos recientemente · únicos',s.recent_active_students],['Avance promedio · matrículas evaluables',fmt(s.average_progress)],['Matrículas no evaluables',data.courses.reduce((n,c) => n+c.states.not_evaluable,0)]];
      $('analytics-summary').replaceChildren(); for (const [label,value] of kpis) { const card = document.createElement('div'), name = document.createElement('span'), number = document.createElement('strong'); card.className = 'analytics-kpi'; name.textContent = label; number.textContent = String(value); card.append(name,number); $('analytics-summary').appendChild(card); }
      const states = Object.fromEntries(Object.keys(stateNames).map(k => [k,data.courses.reduce((n,c) => n+c.states[k],0)]));
      $('analytics-stacked').replaceChildren(); for (const key of Object.keys(stateNames)) { const segment=document.createElement('span'); segment.className='analytics-segment--' + key; segment.style.width=(s.enrollments ? states[key] / s.enrollments * 100 : 0) + '%'; $('analytics-stacked').appendChild(segment); }
      $('analytics-states').replaceChildren(); for (const [key,label] of Object.entries(stateNames)) { const row = document.createElement('div'), title = document.createElement('span'), bar = document.createElement('span'), fill = document.createElement('span'), number = document.createElement('strong'); row.className = 'analytics-state analytics-state--' + key; title.textContent = label; bar.className = 'analytics-bar'; bar.setAttribute('aria-hidden','true'); fill.style.width = (s.enrollments ? states[key] / s.enrollments * 100 : 0) + '%'; bar.appendChild(fill); number.textContent = String(states[key]); row.append(title,bar,number); $('analytics-states').appendChild(row); }
      const comparison = $('analytics-comparison'); comparison.replaceChildren();
      for (const c of data.courses) { const panel = document.createElement('div'), title = document.createElement('strong'); panel.className = 'analytics-comparison-row'; title.textContent = courseName(c.course_id) + (c.evaluable ? '' : ' · No evaluable'); panel.appendChild(title); metric(panel,'Avance promedio',c.average_progress,'reach'); metric(panel,'Finalización',c.completion_rate,'completion'); comparison.appendChild(panel); }
      const body = $('analytics-courses'); body.replaceChildren();
      for (const c of data.courses) { const tr = document.createElement('tr'); const status = ({active:'activo',draft:'borrador',archived:'archivado'})[c.status]; [courseName(c.course_id) + ' · ' + status + (c.evaluable ? '' : ' · no evaluable'),c.enrolled,fmt(c.average_progress),fmt(c.completion_rate),c.states.not_started,c.states.in_progress,c.states.completed,c.states.not_evaluable,when(c.last_activity)].forEach((v,i) => cell(tr,String(v),i === 0)); body.appendChild(tr); }
      $('analytics-activity').textContent = s.recent_active_students + ' estudiantes únicos con actividad en los últimos ' + data.metadata.period_days + ' días.';
      populate(); renderCurriculum(); $('stats-content').hidden = false;
    }
    async function load() {
      const id = guard.identity(); if (!id || !guard.isAuthorized()) { retire(); return; }
      curriculumPage = 1;
      scheduleExpiry(id);
      const current = ++revision, course = $('filter-course').value, period = Number($('filter-period').value);
      clear(); $('stats-status').textContent = 'Cargando analítica…';
      const query = new URLSearchParams({view:'academic-v1',period:String(period)}); if (course) query.set('course',course);
      let result; try { result = await guard.request('/admin/stats?' + query); } catch (_) { result = {ok:false,type:'network'}; }
      if (current !== revision) return;
      if (!guard.isAuthorized() || guard.identity() !== id) { retire(); return; }
      if (!result || !result.ok || result.status !== 200 || !valid(result.data?.data,course,period)) {
        $('stats-status').textContent = result?.status === 503 && result.data?.code === 'ACADEMIC_ANALYTICS_UNAVAILABLE' ? 'La analítica académica no está disponible. Inténtelo nuevamente.' : 'No se pudo cargar la analítica o la respuesta no es válida. Inténtelo nuevamente.';
        return;
      }
      data = result.data.data; if (!course) { catalog = new Map(data.courses.map(c => [c.course_id,c])); }
      render();
      // El catálogo administrativo es la fuente autoritativa de nombres; su fallo no invalida academic-v1.
      guard.request('/admin/courses?action=list').then(result => {
        if (current !== revision || !guard.isAuthorized() || guard.identity() !== id || !result.ok || result.status !== 200 || !Array.isArray(result.data?.data)) return;
        const next = new Map();
        for (const row of result.data.data) { const j = row?.json_data, title = j?.titulo || j?.title || j?.curso?.titulo || j?.curso?.title; if (typeof row?.course_id === 'string' && typeof title === 'string' && title.trim()) next.set(row.course_id,title); }
        names = next; render();
      }).catch(() => {});
      $('stats-status').textContent = data.courses.length ? '' : 'No hay cursos en esta selección.';
    }
    $('analytics-export').addEventListener('click',exportCsv);
    $('analytics-filters').addEventListener('submit',e => { e.preventDefault(); load(); });
    for (const id of ['filter-course','filter-period']) $(id).addEventListener('change',load);
    const resetCurriculum = () => { curriculumPage = 1; renderCurriculum(); };
    for (const id of ['curriculum-course','curriculum-view','curriculum-sort','curriculum-limit']) $(id).addEventListener('change',resetCurriculum);
    $('curriculum-search').addEventListener('input',resetCurriculum);
    $('curriculum-prev').addEventListener('click',() => { if (curriculumPage > 1) { curriculumPage--; renderCurriculum(); } });
    $('curriculum-next').addEventListener('click',() => { if (!$('curriculum-next').disabled) { curriculumPage++; renderCurriculum(); } });
    window.addEventListener('storage',e => { if (e.key === 'quynza-session-generation-admin' || e.key === 'quynza-logout-blocked-admin') retire(); });
    window.addEventListener('pagehide',retire);
    return {load, retire};
  }
  window.QuynzaAcademicAnalytics = {valid, create};
  document.addEventListener('DOMContentLoaded', async () => { await window.QuynzaAuthGuard.ready(); if (window.QuynzaAuthGuard.isAuthorized()) create(window.QuynzaAuthGuard).load(); });
})(window, document);
