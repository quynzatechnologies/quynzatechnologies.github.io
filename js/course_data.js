(function (window) {
  "use strict";
  function valid(data) {
    const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
    const text = v => typeof v === "string" && v.trim().length > 0;
    const path = v => typeof v === "string" && /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.html$/i.test(v);
    if (!object(data) || !Array.isArray(data.estructura) || !data.estructura.length ||
        !data.estructura.some(n => object(n) && n.id === "inicio")) return false;
    const ids = new Set(), stack = [...data.estructura];
    while (stack.length) {
      const n = stack.pop();
      if (!object(n) || !text(n.id) || !text(n.titulo) || !path(n.archivo) || ids.has(n.id) ||
          (Object.prototype.hasOwnProperty.call(n, "enabled") && typeof n.enabled !== "boolean")) return false;
      ids.add(n.id);
      if (n.items !== undefined) { if (!Array.isArray(n.items)) return false; stack.push(...n.items); }
    }
    return true;
  }
  async function load(courseId, localUrl, timeout = 5000) {
    const guard = window.QuynzaAuthGuard;
    const identity = guard && guard.isAuthorized() && guard.identity();
    const current = () => !!identity && identity.role === "student" &&
      typeof identity.user?.id === "string" && !!identity.user.id &&
      guard.hasCourseAccess(courseId) && guard.identity() === identity;
    const denied = () => ({ ok: false, source: null, data: null, availability: "unknown" });
    if (!current()) return denied();
    let remote;
    try {
      remote = await guard.request(
        "/admin/courses?action=academic-get&course_id=" + encodeURIComponent(courseId), { timeout }
      );
    } catch (_) { remote = {ok: false, type: "network"}; }
    if (!current()) return denied();
    const row = remote?.ok && remote.status === 200 && remote.data?.data;
    if (row && row.course_id === courseId && valid(row.json_data)) {
      return current() ? { ok: true, source: "backend", data: row.json_data, availability: "verified" } : denied();
    }
    // La disponibilidad de una copia anterior no puede verificarse sin el backend.
    return denied();
  }
  // Copia destinada a la presentación académica; el original conserva todos sus nodos.
  function available(data) {
    function nodes(list) {
      return list.filter(node => node.enabled !== false).map(node => {
        const copy = { ...node };
        if (Array.isArray(node.items)) copy.items = nodes(node.items);
        return copy;
      });
    }
    return { ...data, estructura: nodes(data.estructura) };
  }
  window.QuynzaCourseData = { load, valid, available };
})(window);
