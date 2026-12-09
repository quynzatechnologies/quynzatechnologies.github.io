(function (window, document) {
  "use strict";
  const role = "student", timeout = 5000;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const validDate = value => typeof value === "string" && /\d{1,2}:\d{2}/.test(value) && Number.isFinite(Date.parse(value));
  function validRow(row, id) {
    return !!row && typeof row === "object" && !Array.isArray(row) && row.user_id === id &&
      typeof row.leccion_id === "string" && !!row.leccion_id.trim() && !row.leccion_id.includes("\0") && typeof row.completado === "boolean" &&
      ["fecha_completado", "ultima_visita"].every(k => !own(row, k) || row[k] === null || validDate(row[k])) &&
      (!own(row, "tiempo_lectura_seg") || row.tiempo_lectura_seg === null || (typeof row.tiempo_lectura_seg === "number" && Number.isFinite(row.tiempo_lectura_seg) && row.tiempo_lectura_seg >= 0));
  }
  function summarize(structure, data, userId) {
    if (!window.QuynzaCourseData.valid(structure) || !data || !Array.isArray(data.completadas) ||
        !data.completadas.every(id => typeof id === "string") || !Array.isArray(data.registros) ||
        !data.registros.every(row => validRow(row, userId)) ||
        !(data.ultima_leccion === null || typeof data.ultima_leccion === "string")) return null;
    const lessons = new Map();
    function visit(node) { if (node.enabled === false) return; if (node.archivo && typeof node.id === "string") lessons.set(node.id, node.titulo); if (Array.isArray(node.items)) node.items.forEach(visit); }
    structure.estructura.forEach(visit);
    // Al reconciliar registros, prevalece la última fila de cada identificador.
    const rows = new Map();
    data.registros.forEach(row => rows.set(row.leccion_id, row));
    let completed = 0, last = null, latest = -Infinity, started = false;
    for (const id of lessons.keys()) {
      const row = rows.get(id);
      if (row) started = true;
      if (row?.completado === true) completed++;
      const date = row && typeof row.ultima_visita === "string" ? Date.parse(row.ultima_visita) : NaN;
      if (Number.isFinite(date) && date > latest) { latest = date; last = id; }
    }
    if (!last && lessons.has(data.ultima_leccion)) last = data.ultima_leccion;
    const total = lessons.size;
    return { completed, total, percent: total ? Math.round(completed * 100 / total) : null, last: last ? lessons.get(last) : null, started: started || !!last };
  }
  function current(session, courseId) {
    const api = window.QuynzaSession, generation = api.generation(role), identity = api.identity(role);
    return !api.isBlocked(role) && generation.ok && generation.value === session.generation &&
      Date.parse(session.expiresAt) > Date.now() && identity?.role === role &&
      identity.user?.id === session.user.id && identity.user.username === session.user.username &&
      identity.expiresAt === session.expiresAt && Array.isArray(identity.courseIds) &&
      identity.courseIds.length === session.courseIds.length && session.courseIds.every(id => identity.courseIds.includes(id)) &&
      (!courseId || session.courseIds.includes(courseId));
  }
  function create(session, cards, onLost) {
    let active = true;
    const states = new Map();
    const alive = id => active && current(session, id);
    function lost(reason) { if (active) { active = false; onLost(reason); } }
    async function request(id, path) {
      if (!alive(id)) { lost("session"); return null; }
      let result;
      try {
        result = await window.QuynzaSession.withSharedSession(role, async () => {
          if (!alive(id)) return { ok: false, type: "blocked" };
          const response = await window.QuynzaAPI.request(path, { method: "GET", credentials: "include", timeout });
          if (!alive(id)) return { ok: false, type: "blocked" };
          // Retirar el contenido antes de liberar el bloqueo, sin adquirir otro bloqueo aquí.
          if (response.status === 401) lost("session");
          else if (response.status === 403 || (response.status === 503 && response.data?.code === "COURSE_ACCESS_UNAVAILABLE")) lost("rights");
          return response;
        });
      } catch (_) { result = { ok: false, type: "network" }; }
      if (!active) return null;
      if (!alive(id)) { lost("session"); return null; }
      return result;
    }
    function totals() {
      const values = [...states.values()];
      const incomplete = values.some(value => value === null) || session.courseIds.length !== cards.filter(card => session.courseIds.includes(card.dataset.course)).length;
      document.getElementById("dashboard-incomplete").hidden = !incomplete;
      const count = predicate => values.filter(value => value && predicate(value)).length;
      document.getElementById("dashboard-in-progress").textContent = (incomplete ? "≥ " : "") + count(v => v.started && v.completed < v.total);
      document.getElementById("dashboard-completed").textContent = (incomplete ? "≥ " : "") + count(v => v.total > 0 && v.completed === v.total);
    }
    async function load(card) {
      const id = card.dataset.course;
      const progress = card.querySelector(".dashboard__progress"), bar = card.querySelector("progress"), last = card.querySelector(".dashboard__last"), link = card.querySelector("a");
      progress.textContent = "Cargando progreso…"; bar.hidden = true; last.hidden = true; last.textContent = ""; link.textContent = "Entrar al curso →";
      link.hidden = true;
      const structure = await request(id, "/admin/courses?action=academic-get&course_id=" + encodeURIComponent(id));
      if (!active) return;
      if (structure?.status === 409 && structure.data?.code === "COURSE_UNAVAILABLE") {
        progress.textContent = "Curso temporalmente no disponible. Conservas tu derecho de acceso."; totals(); return;
      }
      const row = structure?.ok && structure.status === 200 && structure.data?.data;
      if (!row || row.course_id !== id || !window.QuynzaCourseData.valid(row.json_data)) { progress.textContent = "Progreso no disponible."; totals(); return; }
      const remote = await request(id, "/progreso?action=obtener&course_id=" + encodeURIComponent(id) + "&user_id=" + encodeURIComponent(session.user.id));
      if (!active) return;
      const summary = remote?.ok && remote.status === 200 ? summarize(row.json_data, remote.data, session.user.id) : null;
      if (!summary) { progress.textContent = "Progreso no disponible."; totals(); return; }
      states.set(id, summary);
      if (!summary.total) { progress.textContent = "No hay lecciones disponibles."; totals(); return; }
      const label = summary.completed === summary.total ? "Completado" : (summary.started ? "En progreso" : "Sin iniciar");
      progress.textContent = label + " · " + summary.percent + "% · " + summary.completed + " de " + summary.total + " lecciones completadas";
      bar.value = summary.percent; bar.hidden = false;
      if (summary.last) { last.textContent = "Última lección: " + summary.last; last.hidden = false; }
      link.hidden = false;
      link.textContent = (summary.completed === summary.total ? "Revisar curso" : (summary.started ? "Continuar curso" : "Comenzar curso")) + " →";
      totals();
    }
    function start() {
      document.getElementById("dashboard-greeting").textContent = "Hola, " + session.user.username + ". Continúa aprendiendo a tu ritmo.";
      document.getElementById("dashboard-enabled").textContent = String(session.courseIds.length);
      document.getElementById("dashboard-unknown").hidden = session.courseIds.every(id => cards.some(card => card.dataset.course === id));
      cards.filter(card => session.courseIds.includes(card.dataset.course)).forEach(card => states.set(card.dataset.course, null));
      totals();
      cards.filter(card => session.courseIds.includes(card.dataset.course)).forEach(load);
    }
    return { start, stop() {
      active = false;
      document.getElementById("dashboard-greeting").textContent = "";
      for (const card of cards) {
        card.querySelector(".dashboard__progress").textContent = "";
        card.querySelector("progress").hidden = true;
        card.querySelector(".dashboard__last").textContent = "";
        card.querySelector(".dashboard__last").hidden = true;
      }
      states.clear();
    } };
  }
  window.QuynzaAcademicDashboard = { create, summarize };
})(window, document);
