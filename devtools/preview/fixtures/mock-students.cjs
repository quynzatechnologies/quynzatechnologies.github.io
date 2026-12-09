// Datos ficticios en memoria; se descartan al cerrar el simulador.
function createMockStudents(structures, session, rowsFor) {
 const key='_quynza_course_lifecycle';
 structures['ejemplo-archivado']={titulo:'Curso archivado',estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}],[key]:{status:'archived'}};
 const spec=[
  ['9007199254740993','estudiante-demo',['logica','iot'],true,'partial'],
  ['2','estudiante-completo',['iot'],true,'complete'],
  ['3','estudiante-sin-progreso',['iot'],true,'none'],
  ['4','estudiante-sin-cursos',[],true,'none'],
  ['5','estudiante-deshabilitado',['logica'],false,'partial'],
  ['6','estudiante-no-disponible',['ejemplo-archivado'],true,'none']
 ];
 const users=spec.map(([id,username,courseIds,enabled,seed])=>({id,username,courseIds,enabled,seed,version:0,registered_at:'2026-01-01T12:00:00.000Z'}));
 function lessons(node,enabled=true) { const on=enabled && node.enabled!==false; return (on?[node.id]:[]).concat((node.items||[]).flatMap(child=>lessons(child,on))); }
 function ids(course) { return (structures[course]?.estructura || []).flatMap(x=>lessons(x)); }
 for (const s of users) {
  session.addAccount({user:{id:s.id,username:s.username},password:'demo-local',courseIds:s.courseIds,enabled:s.enabled});
  const rows=rowsFor(s.id);
  for (const course of s.courseIds) {
   if (!rows[course]) continue;
   const list=ids(course), chosen=s.seed==='complete'?list:s.seed==='partial'?list.slice(0,1):[];
   for (const leccion_id of chosen) rows[course].set(leccion_id,{user_id:s.id,leccion_id,completado:true,fecha_completado:'2026-01-02T12:00:00.000Z',ultima_visita:'2026-01-02T12:00:00.000Z',tiempo_lectura_seg:120});
  }
 }
 function syncAccounts() {
  for (const account of session.allAccounts()) if (!users.some(u=>u.id===account.user.id)) users.push({id:account.user.id,username:account.user.username,courseIds:account.courseIds,enabled:account.enabled!==false,seed:'none',version:0,registered_at:account.registeredAt || new Date().toISOString()});
 }
 function profile(s) {
  const rows=rowsFor(s.id);
  const courses=s.courseIds.map(course_id=>{
   const structure=structures[course_id], course_status=structure?.[key]?.status || 'active', enabled=ids(course_id), entries=rows[course_id] || new Map();
   const evaluable=course_status==='active' && ['iot','logica','micropython'].includes(course_id) && enabled.length>0;
   const complete=enabled.filter(x=>entries.get(x)?.completado).length;
   const visited=enabled.some(x=>entries.get(x)?.ultima_visita);
   const dates=enabled.map(x=>entries.get(x)?.ultima_visita).filter(x=>x && Date.parse(x)<=Date.now()).sort();
   return {course_id,course_status,enabled_lessons:enabled.length,completed_lessons:evaluable?complete:null,progress:evaluable?complete/enabled.length*100:null,enrollment_state:!evaluable?'not_evaluable':complete===enabled.length?'completed':complete||visited?'in_progress':'not_started',last_activity:dates.at(-1)||null};
  });
  const evaluated=courses.filter(c=>c.progress!==null), dates=courses.map(c=>c.last_activity).filter(Boolean).sort();
  return {id:s.id,username:s.username,registered_at:s.registered_at,enabled:s.enabled,version:String(s.version),courses,average_progress:evaluated.length?evaluated.reduce((n,c)=>n+c.progress,0)/evaluated.length:null,last_activity:dates.at(-1)||null};
 }
 // The simulator mirrors GEN-04.E's definitions using its own in-memory records.
 function academic(course,days,now=Date.now()) {
  syncAccounts();
  const start=now-days*86400000, profiles=users.map(profile), selected=Object.entries(structures).filter(([id])=>!course||id===course);
  const ratio=(a,b)=>b?a/b*100:null, recent=new Set(), rightUsers=new Set();
  const result=selected.map(([course_id,structure])=>{
   const course_status=structure?.[key]?.status||'active', inventory=[], mods=[];
   function visit(node,ancestors,enabled) { const on=enabled&&node.enabled!==false; if(on){inventory.push({id:node.id,title:node.titulo,file:node.archivo,ancestors});if(node.items?.length)mods.push({id:node.id,title:node.titulo});} for(const child of node.items||[])visit(child,[...ancestors,node.id],on); }
   for(const n of structure.estructura||[])visit(n,[],true);
   const enrolled=users.filter(u=>u.courseIds.includes(course_id)); enrolled.forEach(u=>rightUsers.add(u.id));
   const evaluable=course_status==='active'&&['iot','logica','micropython'].includes(course_id)&&inventory.length>0;
   const states={not_started:0,in_progress:0,completed:0,not_evaluable:0}; let sum=0,last=null;
   for(const u of enrolled){const p=profiles.find(x=>x.id===u.id).courses.find(c=>c.course_id===course_id);states[p.enrollment_state]++;if(p.progress!==null)sum+=p.progress;if(p.last_activity&&(!last||Date.parse(p.last_activity)>Date.parse(last)))last=p.last_activity;for(const r of (rowsFor(u.id)[course_id]||new Map()).values()){const t=Date.parse(r.ultima_visita);if(Number.isFinite(t)&&t>=start&&t<=now)recent.add(u.id);}}
   const lessons=inventory.map(l=>{let visitors=0,completed=0,pending=0;for(const u of enrolled){const r=(rowsFor(u.id)[course_id]||new Map()).get(l.id);if(r?.completado)completed++;if(r?.ultima_visita){visitors++;if(!r.completado)pending++;}}return {...l,enrolled:enrolled.length,visitors:evaluable?visitors:null,completed:evaluable?completed:null,visited_not_completed:evaluable?pending:null,reach_rate:evaluable?ratio(visitors,enrolled.length):null,completion_among_visitors:evaluable?ratio(visitors-pending,visitors):null};});
   const modules=mods.map(m=>{const members=lessons.filter(l=>l.id===m.id||l.ancestors.includes(m.id));if(!evaluable)return {...m,enabled_lessons:members.length,enrolled:enrolled.length,lesson_enrollments:null,visits:null,completions:null,reach_rate:null,completion_among_visitors:null};const visits=members.reduce((n,l)=>n+l.visitors,0),completions=members.reduce((n,l)=>n+l.completed,0),vc=members.reduce((n,l)=>n+l.visitors-l.visited_not_completed,0),pairs=enrolled.length*members.length;return {...m,enabled_lessons:members.length,enrolled:enrolled.length,lesson_enrollments:pairs,visits,completions,reach_rate:ratio(visits,pairs),completion_among_visitors:ratio(vc,visits)};});
   const ev=states.not_started+states.in_progress+states.completed;
   return {course_id,status:course_status,evaluable,enrolled:enrolled.length,enabled_lessons:inventory.length,states,average_progress:ev?sum/ev:null,completion_rate:ratio(states.completed,ev),last_activity:last,modules,lessons};
  });
  const enrollments=result.reduce((n,c)=>n+c.enrolled,0), evaluable=result.reduce((n,c)=>n+c.enrolled-c.states.not_evaluable,0), completed=result.reduce((n,c)=>n+c.states.completed,0);
  return {version:'1',availability:'available',metadata:{generated_at:new Date(now).toISOString(),period_days:days,period_start:new Date(start).toISOString(),period_end:new Date(now).toISOString(),timezone:'America/Bogota',consistency:'separate_reads_not_snapshot',course_filter:course||null},summary:{student_accounts:users.length,students_with_rights:rightUsers.size,enrollments,active_course_enrollments:result.filter(c=>c.status==='active').reduce((n,c)=>n+c.enrolled,0),evaluable_enrollments:evaluable,average_progress:evaluable?result.reduce((n,c)=>n+(c.average_progress||0)*(c.enrolled-c.states.not_evaluable),0)/evaluable:null,completion_rate:ratio(completed,evaluable),recent_active_students:recent.size},courses:result};
 }
 const reply=(status,data)=>({status,data});
 function handle(url,method,body) {
  syncAccounts();
  const q=url.searchParams, action=q.get('action');
  if ([...new Set(q.keys())].some(k=>q.getAll(k).length!==1)) return reply(400,{error:'Entrada inválida'});
  if (method==='POST') {
   if ([...q.keys()].some(k=>k!=='view') || !body || typeof body!=='object' || Object.keys(body).sort().join(',')!=='enabled,id,version' || typeof body.enabled!=='boolean') return reply(400,{error:'Entrada inválida'});
   const s=users.find(x=>x.id===body.id);
   if (!s || String(s.version)!==body.version || s.enabled===body.enabled) return reply(409,{code:'STUDENT_CONFLICT'});
   s.enabled=body.enabled; s.version++; session.setEnabled(s.id,s.enabled);
   return reply(200,{data:{id:s.id,enabled:s.enabled,version:String(s.version)}});
  }
  if (action==='profile') { const s=users.find(x=>x.id===q.get('id')); return s?reply(200,{data:profile(s)}):reply(404,{error:'Estudiante no encontrado'}); }
  if (action!=='list') return reply(400,{error:'Entrada inválida'});
  const page=Number(q.get('page')||1), limit=Number(q.get('limit')||20), search=(q.get('search')||'').toLocaleLowerCase('es'),course=q.get('course')||'',status=q.get('status')||'';
  if (!Number.isSafeInteger(page)||page<1||![10,20,50].includes(limit)||!['','enabled','disabled'].includes(status)) return reply(400,{error:'Entrada inválida'});
  const filtered=users.filter(s=>s.username.toLocaleLowerCase('es').includes(search)&&(!course||s.courseIds.includes(course))&&(!status||s.enabled===(status==='enabled')));
  return reply(200,{data:{totals:{registered:users.length,enabled:users.filter(s=>s.enabled).length,disabled:users.filter(s=>!s.enabled).length},total:filtered.length,page,limit,items:filtered.slice((page-1)*limit,page*limit).map(profile),course_ids:Object.keys(structures),consistency:'separate_reads_not_snapshot'}});
 }
 return {handle,academic};
}
module.exports={createMockStudents};
