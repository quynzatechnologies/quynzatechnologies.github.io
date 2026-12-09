// Agregados exclusivamente ficticios; A participa en IoT y Lógica.
function academic(course, days, now = Date.now()) {
  const ago = daysAgo => new Date(now - daysAgo * 86400000).toISOString();
  const lesson = (id,title,enrolled,visitors,completed,pending) => ({id,title,file:id+'.html',ancestors:id === 'inicio' ? [] : ['inicio'],enrolled,visitors,completed,visited_not_completed:pending,reach_rate:enrolled ? visitors/enrolled*100 : null,completion_among_visitors:visitors ? (visitors-pending)/visitors*100 : null});
  const iotLessons = [lesson('inicio','Introducción a IoT',2,1,1,0),lesson('sensores','Sensores',2,1,1,0)];
  const logicLessons = [lesson('inicio','Fundamentos de lógica',2,1,1,1),lesson('compuertas','Compuertas',2,0,0,0)];
  const moduleFor = (title,lessons) => ({id:'inicio',title,enabled_lessons:2,enrolled:2,lesson_enrollments:4,visits:lessons.reduce((n,l)=>n+l.visitors,0),completions:lessons.reduce((n,l)=>n+l.completed,0),reach_rate:lessons.reduce((n,l)=>n+l.visitors,0)/4*100,completion_among_visitors:lessons.reduce((n,l)=>n+l.visitors-l.visited_not_completed,0)/lessons.reduce((n,l)=>n+l.visitors,0)*100});
  const courses = [
    {course_id:'iot',status:'active',evaluable:true,enrolled:2,enabled_lessons:2,states:{not_started:1,in_progress:0,completed:1,not_evaluable:0},average_progress:50,completion_rate:50,last_activity:ago(20),modules:[moduleFor('Introducción a IoT',iotLessons)],lessons:iotLessons},
    {course_id:'logica',status:'active',evaluable:true,enrolled:2,enabled_lessons:2,states:{not_started:0,in_progress:2,completed:0,not_evaluable:0},average_progress:25,completion_rate:0,last_activity:ago(60),modules:[moduleFor('Fundamentos de lógica',logicLessons)],lessons:logicLessons},
    {course_id:'micropython',status:'active',evaluable:false,enrolled:1,enabled_lessons:0,states:{not_started:0,in_progress:0,completed:0,not_evaluable:1},average_progress:null,completion_rate:null,last_activity:null,modules:[],lessons:[]}
  ];
  const chosen = course ? courses.filter(c=>c.course_id===course) : courses;
  const rights = course ? ({iot:2,logica:2,micropython:1})[course] : 4;
  const enrolled = chosen.reduce((n,c)=>n+c.enrolled,0), evaluable = chosen.reduce((n,c)=>n+(c.evaluable?c.enrolled:0),0);
  const recent = (days >= 20 && (!course || course === 'iot') ? 1 : 0) + (days >= 60 && (!course || course === 'logica') ? 1 : 0);
  return {version:'1',availability:'available',metadata:{generated_at:new Date(now).toISOString(),period_days:days,period_start:ago(days),period_end:new Date(now).toISOString(),timezone:'America/Bogota',consistency:'separate_reads_not_snapshot',course_filter:course || null},summary:{student_accounts:4,students_with_rights:rights,enrollments:enrolled,active_course_enrollments:enrolled,evaluable_enrollments:evaluable,average_progress:evaluable ? chosen.reduce((n,c)=>n+(c.average_progress || 0)*c.enrolled,0)/evaluable : null,completion_rate:evaluable ? chosen.reduce((n,c)=>n+c.states.completed,0)/evaluable*100 : null,recent_active_students:recent},courses:chosen};
}
module.exports = {academic};
