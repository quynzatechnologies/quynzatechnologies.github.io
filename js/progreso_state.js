(function (window) {
  "use strict";
  const prefix = "progreso_local_v2:";
  const states = Object.create(null), initializing = Object.create(null);
  const observers = new Set();
  function subscribe(callback) { observers.add(callback); return () => observers.delete(callback); }
  function notify(courseId) { for (const callback of observers) { try { callback(courseId); } catch (_) { /* La presentación no debe afectar la persistencia. */ } } }
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function identity() {
    const g = window.QuynzaAuthGuard;
    const i = g && g.isAuthorized() && g.identity();
    return i && i.role === "student" && typeof i.user?.id === "string" && i.user.id ? i : null;
  }
  function current(st) { return !!st && identity() === st.identity && window.QuynzaAuthGuard.hasCourseAccess(st.courseId) && states[st.courseId] === st; }
  function key(course, id) { return prefix + encodeURIComponent(id) + ":" + encodeURIComponent(course); }
  function date(value) { const t = typeof value === "string" ? Date.parse(value) : NaN; return Number.isFinite(t) ? t : -Infinity; }
  function lessons(tree) {
    const ids = [];
    function visit(node) { if (!node || typeof node !== "object" || node.enabled === false) return; if (node.archivo && typeof node.id === "string") ids.push(node.id); if (Array.isArray(node.items)) node.items.forEach(visit); }
    if (Array.isArray(tree)) tree.forEach(visit);
    return ids;
  }
  function readLocal(course, id) {
    try {
      const raw = localStorage.getItem(key(course, id));
      if (!raw) return { data: null, failed: false };
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object" || Array.isArray(data) ||
          (data.registros != null && (typeof data.registros !== "object" || Array.isArray(data.registros))) ||
          (data.completadas != null && !Array.isArray(data.completadas)) ||
          (data.pendientes != null && (typeof data.pendientes !== "object" || Array.isArray(data.pendientes)))) throw Error("invalid");
      return { data, failed: false };
    } catch (_) { return { data: null, failed: true }; }
  }
  function save(st) {
    if (!current(st) || st.localStorageFailed) return;
    try { localStorage.setItem(key(st.courseId, st.identity.user.id), JSON.stringify({ ultima_leccion: st.ultima_leccion, completadas: [...st.completadas], registros: st.registros, pendientes: st.pendientes })); }
    catch (_) { st.localStorageFailed = true; notice(st); }
  }
  function normalize(local) {
    const rows = Object.create(null), pending = Object.create(null);
    let incompatible = false;
    if (!local) return { rows, pending, incompatible };
    for (const [id, row] of Object.entries(local.registros || {})) {
      if (!id || !row || typeof row !== "object" || Array.isArray(row) || (row.leccion_id != null && row.leccion_id !== id) || typeof row.completado !== "boolean") { incompatible = true; continue; }
      rows[id] = { ...row, leccion_id: id };
    }
    for (const id of local.completadas || []) {
      if (typeof id !== "string" || !id) { incompatible = true; continue; }
      if (!own(rows, id)) rows[id] = { leccion_id: id, completado: true, tiempo_lectura_seg: 0 };
      else if (!rows[id].completado) incompatible = true;
    }
    for (const [id, value] of Object.entries(local.pendientes || {})) {
      if (typeof value !== "boolean" || !rows[id] || rows[id].completado !== value) { incompatible = true; continue; }
      pending[id] = value;
    }
    return { rows, pending, incompatible };
  }
  function newestVisit(target, localRow, remoteRow) {
    target.ultima_visita = date(localRow?.ultima_visita) > date(remoteRow?.ultima_visita) ? localRow.ultima_visita : remoteRow?.ultima_visita;
    return target;
  }
  function reconcile(st, remote, local, online) {
    const parsed = normalize(local), rows = parsed.rows, pending = parsed.pending;
    if (parsed.incompatible) st.localStorageFailed = true;
    if (online) {
      const server = Object.create(null);
      for (const row of remote.registros) server[row.leccion_id] = row;
      for (const id of Object.keys(rows)) {
        if (!own(pending, id)) {
          if (own(server, id)) {
            const localRow = rows[id], remoteRow = server[id];
            rows[id] = newestVisit({ ...remoteRow }, localRow, remoteRow);
          } else rows[id] = { ...rows[id], completado: false };
        } else if ((server[id]?.completado ?? false) === pending[id]) {
          delete pending[id];
          if (server[id]) rows[id] = newestVisit({ ...rows[id], ...server[id] }, rows[id], server[id]);
        } else if (server[id]) {
          const localRow = rows[id];
          rows[id] = newestVisit({ ...server[id], ...localRow, completado: pending[id] }, localRow, server[id]);
        }
      }
      for (const id of Object.keys(server)) if (!own(rows, id)) rows[id] = { ...server[id] };
    }
    st.registros = rows; st.pendientes = pending;
    st.completadas = new Set(Object.keys(rows).filter(id => rows[id].completado === true));
    let last = null, latest = -Infinity;
    for (const id of st.allLessons) {
      const t = date(rows[id]?.ultima_visita);
      if (t > latest) { latest = t; last = id; }
    }
    if (!last) {
      const fallback = [online && remote.ultima_leccion, local?.ultima_leccion];
      last = fallback.find(id => st.allLessons.includes(id)) || null;
    }
    st.ultima_leccion = last;
  }
  async function init(courseId, structure) {
    const session = identity(); if (!session || !window.QuynzaAuthGuard.hasCourseAccess(courseId)) return null;
    const token = {}; initializing[courseId] = token; delete states[courseId];
    const local = readLocal(courseId, session.user.id);
    let result; try { result = await ProgresoAPI.obtenerProgreso(courseId); } catch (_) { result = { ok: false }; }
    if (identity() !== session || !window.QuynzaAuthGuard.hasCourseAccess(courseId) || initializing[courseId] !== token) return null;
    const st = { ready: true, identity: session, courseId, allLessons: lessons(structure), localStorageFailed: local.failed,
      remoteReadFailed: !result.ok, syncUnconfirmed: !result.ok, loggedIn: true, writes: Object.create(null), versions: Object.create(null) };
    reconcile(st, result.data, local.data, result.ok);
    st.syncUnconfirmed ||= Object.keys(st.pendientes).length > 0;
    states[courseId] = st; save(st); notice(st); return st;
  }
  function valid(st, id) { return st?.ready && current(st) && st.allLessons.includes(id); }
  function row(st, id) {
    if (!own(st.registros, id)) st.registros[id] = { leccion_id: id, completado: false, tiempo_lectura_seg: 0 };
    return st.registros[id];
  }
  function payload(record, modo) { const result = { modo, leccion_id: record.leccion_id, ultima_visita: record.ultima_visita || new Date().toISOString(), tiempo_lectura_seg: typeof record.tiempo_lectura_seg === "number" && Number.isFinite(record.tiempo_lectura_seg) && record.tiempo_lectura_seg >= 0 ? record.tiempo_lectura_seg : 0 }; if (modo === "estado") result.completado = record.completado; return result; }
  function write(st, id, snapshot, version, explicit, recovering = false) {
    const previous = st.writes[id] || Promise.resolve();
    const operation = previous.then(async () => {
      if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
      if (st.remoteReadFailed || (st.recovering && !recovering)) return { ok: false, reason: "READ_FAILED" };
      let result; try { result = await ProgresoAPI.guardarProgreso(st.courseId, snapshot); } catch (_) { result = { ok: false, reason: "NETWORK_ERROR" }; }
      if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
      if (result.ok && st.versions[id] === version && (explicit ? st.pendientes[id] === snapshot.completado : !own(st.pendientes, id))) {
        const authoritative = result.data.data[0], localRow = st.registros[id];
        st.registros[id] = newestVisit({ ...authoritative }, localRow, authoritative);
        if (authoritative.completado) st.completadas.add(id); else st.completadas.delete(id);
        if (explicit) delete st.pendientes[id];
      }
      if (!result.ok) st.syncUnconfirmed = true;
      else if (explicit && !Object.keys(st.pendientes).length) st.syncUnconfirmed = false;
      save(st); notice(st); return result;
    });
    st.writes[id] = operation;
    operation.finally(() => { if (st.writes[id] === operation) delete st.writes[id]; });
    return operation;
  }
  async function onLessonChange(courseId, id) {
    const st = states[courseId]; if (!valid(st, id)) return;
    st.ultima_leccion = id; const record = row(st, id); record.ultima_visita = new Date().toISOString(); save(st);
    if (st.remoteReadFailed || own(st.pendientes, id)) return { ok: false, reason: "READ_FAILED" };
    return write(st, id, payload(record, "visita"), st.versions[id], false);
  }
  function setCompleted(courseId, id, value) {
    const st = states[courseId]; if (!valid(st, id)) return;
    const record = row(st, id); record.completado = value; record.ultima_visita = new Date().toISOString();
    if (value) st.completadas.add(id); else st.completadas.delete(id);
    st.pendientes[id] = value; st.versions[id] = (st.versions[id] || 0) + 1; st.syncUnconfirmed = true;
    save(st); notice(st); return write(st, id, payload(record, "estado"), st.versions[id], true);
  }
  function marcarComoCompletado(courseId, id) { return setCompleted(courseId, id, true); }
  function toggleCompletado(courseId, id) { const st = states[courseId]; if (valid(st, id)) return setCompleted(courseId, id, !st.completadas.has(id)); }
  async function sincronizar(courseId) {
    const st = states[courseId]; if (!current(st) || st.recovering) return { ok: false, reason: "SESSION_ERROR" };
    st.recovering = true;
    try {
      // Wait for outstanding writes before the read, so it is an authoritative snapshot.
      await Promise.all(Object.values(st.writes));
      if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
      let result; try { result = await ProgresoAPI.obtenerProgreso(courseId); } catch (_) { result = { ok: false }; }
      if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
      if (!result.ok) { st.remoteReadFailed = true; st.syncUnconfirmed = true; notice(st); return result; }
      const local = { ultima_leccion: st.ultima_leccion, completadas: [...st.completadas], registros: st.registros, pendientes: st.pendientes };
      reconcile(st, result.data, local, true); st.remoteReadFailed = false; save(st); notify(st.courseId);
      for (const id of Object.keys(st.pendientes)) {
        if (!current(st)) return { ok: false, reason: "SESSION_ERROR" };
        if (!st.allLessons.includes(id)) continue;
        const result = await write(st, id, payload(st.registros[id], "estado"), st.versions[id], true, true);
        if (!result.ok) { notice(st); return result; }
      }
      st.syncUnconfirmed = Object.keys(st.pendientes).length > 0; save(st); notice(st);
      return { ok: !st.syncUnconfirmed };
    } finally { st.recovering = false; }
  }
  function notice(st) {
    notify(st.courseId);
    const container = document.getElementById("content-curso"); if (!container) return;
    let el = document.getElementById("progreso-aviso");
    if (!st.syncUnconfirmed && !st.localStorageFailed) { if (el && typeof el.remove === "function") el.remove(); return; }
    if (!el) { el = document.createElement("p"); el.id = "progreso-aviso"; el.className = "alert alert-warning"; el.setAttribute("role", "status"); container.insertBefore(el, document.getElementById("content")); }
    el.textContent = st.localStorageFailed ? "No se pudo acceder al almacenamiento de este navegador. No está garantizado que tus cambios se conserven aquí." + (st.syncUnconfirmed ? " La sincronización con el servidor tampoco está confirmada." : "") : "La sincronización con el servidor no está confirmada. Puedes continuar estudiando; tus cambios se conservarán en este navegador.";
    if (st.syncUnconfirmed && typeof el.appendChild === "function") {
      const button = document.createElement("button"); button.type = "button"; button.textContent = " Sincronizar progreso";
      button.onclick = async () => { button.disabled = true; const result = await sincronizar(st.courseId); if (result.ok && current(st) && window.location?.reload) window.location.reload(); else button.disabled = false; };
      el.appendChild(button);
    }
  }
  window.ProgresoState = { init, onLessonChange, marcarComoCompletado, toggleCompletado, getState: course => current(states[course]) ? states[course] : null, sincronizar, subscribe };
})(window);
