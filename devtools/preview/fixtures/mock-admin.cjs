// Sesión y datos administrativos ficticios, aislados y efímeros.
const curriculum = require('./mock-curriculum.cjs');
const { academic } = require('./mock-analytics.cjs');
const { createMockStudents } = require('./mock-students.cjs');
const { createMockCodes } = require('./mock-codes.cjs');
const { products: productCatalog } = require('./mock-scenarios.cjs');
function createMockAdmin(structures, scenario = {}, session, rowsFor) {
  let signedIn = false;
  let expiresAt = '';
  const user = { id: 'preview-admin-001', username: 'admin-demo' };
  const courses = new Map(Object.entries(structures).map(([course_id, json_data]) => [course_id, { course_id, json_data, updated_at: null }]));
  const lifecycleKey = '_quynza_course_lifecycle';
  const statusOf = data => data[lifecycleKey]?.status || 'active';
  const codes = session ? createMockCodes(session,scenario) : null;
  const students = session && rowsFor ? createMockStudents(structures, session, rowsFor) : null;
  const demo = id => ({id,titulo:id,estructura:[{id:'inicio',titulo:'Inicio',archivo:'index.html'}]});
  for (const [id,status] of [['ejemplo-borrador','draft'],['ejemplo-archivado','archived']]) {
    const json_data = {...demo(id),[lifecycleKey]:{status}}; courses.set(id,{course_id:id,json_data,updated_at:null});
    structures[id] = json_data;
  }
  let revision = 0;
  let messages = [
    { id: 'demo-1', name: 'Visitante ficticio', email: 'demo@example.test', subject: 'información', message: 'Mensaje de ejemplo para la revisión local.', created_at: '2026-01-01T12:00:00Z', read: false },
    { id: 'demo-2', name: 'Ángela & Tomás', email: 'ejemplo@example.test', subject: 'soporte', message: 'Primera línea con caracteres especiales: ñ, &, < y >.\nSegunda línea de una consulta ficticia.\n\n' + 'Texto largo de ejemplo para revisar el ajuste. '.repeat(35), created_at: '2026-02-03T14:30:00Z', read: true },
    { id: 'demo-3', name: '<img src=x onerror=alert(1)>', email: 'seguridad@example.test', subject: 'otro', message: '<script>alert("solo texto")</script>\n<img src=x onerror=alert(1)>', created_at: '2026-03-10T09:00:00Z', read: false }
  ];
  const views = new Set(['overview-v1', 'academic-v1', 'global', 'usuarios', 'lecciones-populares', 'lecciones-abandonadas', 'actividad-hora', 'actividad-dia', 'tiempo-lectura', 'ranking', 'ultima']);
  const reply = (status, data) => ({ status, data });
  function endpoint(url, method) {
    const action = url.searchParams.get('action');
    return (url.pathname === '/api/admin/login' && ((method === 'GET' && action === 'session') || (method === 'POST' && (action === null || action === 'logout')))) ||
      (url.pathname === '/api/admin/courses' && ((method === 'GET' && ['list', 'get'].includes(action)) || method === 'POST')) ||
      (url.pathname === '/api/admin/courses_upload' && method === 'POST') ||
      (url.pathname === '/api/admin/messages/list' && method === 'GET') ||
      (['/api/admin/messages/mark-read', '/api/admin/messages/delete'].includes(url.pathname) && method === 'POST') ||
      (url.pathname === '/api/admin/stats' && ((method === 'GET' && views.has(url.searchParams.get('view'))) || (['GET','POST'].includes(method) && ['students-v1','codes-v1'].includes(url.searchParams.get('view')))));
  }
  function handle(url, method, body) {
    if (!endpoint(url, method)) return null;
    if (url.pathname === '/api/admin/login') {
      const action = url.searchParams.get('action');
      if (action === 'logout') { signedIn = false; return reply(200, { local: true, remoteRevoked: true }); }
      if (method === 'POST') {
        if (body?.username !== 'admin-demo' || body?.password !== 'admin-local') return reply(401, { error: 'Credenciales inválidas' });
        signedIn = true; expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
        return reply(200, { success: true, admin: true, username: user.username, expiresAt });
      }
      return signedIn && Date.now() < Date.parse(expiresAt) ? reply(200, { role: 'admin', user, expiresAt }) : reply(401, { error: 'Sesión no disponible' });
    }
    if (!signedIn || Date.now() >= Date.parse(expiresAt)) return reply(401, { error: 'Sesión no disponible' });
    if (url.pathname === '/api/admin/stats' && url.searchParams.get('view') === 'codes-v1') return codes ? codes.handle(url,method,body) : reply(503,{error:'Códigos no disponible'});
    if (url.pathname === '/api/admin/stats' && url.searchParams.get('view') === 'students-v1') return students ? students.handle(url,method,body) : reply(503,{error:'Estudiantes no disponible'});
    if (url.pathname === '/api/admin/stats' && url.searchParams.get('view') === 'overview-v1') {
      if ([...url.searchParams.keys()].some(k=>k!=='view' || url.searchParams.getAll(k).length!==1)) return reply(400,{error:'Filtro inválido'});
      const studentData=students?.handle(new URL('http://local/api/admin/stats?view=students-v1&action=list'), 'GET').data?.data;
      const academicData=students?.academic(null,30), summary=academicData?.summary;
      const courseTotals={total:courses.size,active:0,draft:0,archived:0};for(const row of courses.values())courseTotals[statusOf(row.json_data)]++;
      const allCodes=session?.allCodes() || [], products=new Map(Object.keys(productCatalog).map(id=>[id,{id,name:null,registered:0,unused:0,used:0}]));
      for(const code of allCodes){if(!products.has(code.product))products.set(code.product,{id:code.product,name:null,registered:0,unused:0,used:0});const p=products.get(code.product);p.registered++;p[code.used?'used':'unused']++;}
      const ratio=(a,b)=>b?a/b*100:null, list=[...products.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(p=>({...p,utilization:ratio(p.used,p.registered)}));
      const used=allCodes.filter(c=>c.used).length, read=messages.filter(m=>m.read).length;
      const sections={students:studentData?.totals || null,courses:scenario.courseReadError?null:courseTotals,codes:{registered:allCodes.length,used,unused:allCodes.length-used,utilization:ratio(used,allCodes.length),products:list},messages:{total:messages.length,read,unread:messages.length-read},academic:scenario.analyticsError||!summary?null:{enrollments:summary.enrollments,recent_active_students:summary.recent_active_students,evaluable_enrollments:summary.evaluable_enrollments,average_progress:summary.average_progress,completed_enrollments:academicData.courses.reduce((n,c)=>n+c.states.completed,0),completion_rate:summary.completion_rate}};
      return reply(200,{data:{version:'1',generated_at:new Date().toISOString(),consistency:'separate_reads_not_snapshot',sections}});
    }
    if (url.pathname === '/api/admin/stats') {
      if (url.searchParams.get('view') !== 'academic-v1') return reply(200, {data: []});
      const course = url.searchParams.get('course'), period = url.searchParams.get('period') ?? '30';
      if ([...url.searchParams.keys()].some(k => !['view','course','period'].includes(k) || url.searchParams.getAll(k).length !== 1) || (course !== null && !['iot','logica','micropython'].includes(course)) || !['7','30','90'].includes(period)) return reply(400,{error:'Filtro inválido'});
      if (scenario.analyticsError) return reply(503,{error:'Analítica no disponible',code:'ACADEMIC_ANALYTICS_UNAVAILABLE',availability:'unavailable'});
      return reply(200,{data:students ? students.academic(course,Number(period)) : academic(course,Number(period))});
    }
    if (url.pathname === '/api/admin/messages/list') return reply(200, messages);
    if (url.pathname.startsWith('/api/admin/messages/')) {
      const message = messages.find(row => row.id === body?.id);
      if (!message) return reply(404, { error: 'Mensaje no encontrado' });
      if (url.pathname.endsWith('/delete')) messages = messages.filter(row => row.id !== body.id); else message.read = true;
      return reply(200, { success: true });
    }
    if (method === 'GET') {
      if (scenario.courseReadError) return reply(503, { error: 'Lectura simulada no disponible' });
      if (url.searchParams.get('action') === 'list') return reply(200, { data: [...courses.values()] });
      const row = courses.get(url.searchParams.get('course_id'));
      return row ? reply(200, { data: row }) : reply(404, { code: 'COURSE_NOT_FOUND' });
    }
    const id = body?.course_id, data = body?.json_data, action = url.pathname.endsWith('/courses_upload') ? 'save' : (body?.action || 'save');
    if (scenario.courseWriteError) return reply(503, { error: 'Guardado simulado no confirmado' });
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(id) || !['create','save','publish','archive','restore'].includes(action)) return reply(400,{error:'Datos invalidos'});
    const create = action === 'create', old = courses.get(id);
    if (create && old) return reply(409,{code:'COURSE_ALREADY_EXISTS'});
    if (!create && !old) return reply(404,{code:'COURSE_NOT_FOUND'});
    if (!create && Object.hasOwn(body,'expected_updated_at') && body.expected_updated_at !== old.updated_at) return reply(409,{code:'COURSE_CONFLICT'});
    let next;
    if (['create','save'].includes(action)) {
      if (!curriculum.valid(data) || (create && ![data.titulo,data.title,data.curso?.titulo,data.curso?.title].some(v => typeof v === 'string' && v.trim()))) return reply(400,{error:'Datos invalidos'});
      next = JSON.parse(JSON.stringify(data)); delete next[lifecycleKey];
      if (create) next[lifecycleKey] = {status:'draft'};
      else if (Object.hasOwn(old.json_data,lifecycleKey)) next[lifecycleKey] = old.json_data[lifecycleKey];
    } else {
      if (!Object.hasOwn(body,'expected_updated_at')) return reply(400,{error:'Version requerida'});
      const target = ({draft:{publish:'active',archive:'archived'},active:{archive:'archived'},archived:{restore:'draft'}})[statusOf(old.json_data)]?.[action];
      if (!target) return reply(409,{code:'COURSE_TRANSITION_INVALID'});
      if (action === 'publish' && !['iot','logica','micropython'].includes(id)) return reply(409,{code:'COURSE_INTEGRATION_PENDING'});
      next = {...old.json_data,[lifecycleKey]:{status:target}};
    }
    const row = {course_id:id,json_data:next,updated_at:new Date(Date.UTC(2026,0,1) + ++revision * 1000).toISOString()}; courses.set(id,row);
    structures[id] = row.json_data;
    return reply(create ? 201 : 200,{data:[row]});
  }
  return { endpoint, handle };
}
module.exports = { createMockAdmin };
