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
      if (!object(n) || !text(n.id) || !text(n.titulo) || !path(n.archivo) || ids.has(n.id)) return false;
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
    const denied = () => ({ ok: false, source: null, data: null });
    if (!current()) return denied();
    const key = "course_json_" + courseId;
    let remote;
    try {
      remote = await guard.request(
        "/admin/courses?action=academic-get&course_id=" + encodeURIComponent(courseId), { timeout }
      );
    } catch (_) { remote = {ok: false, type: "network"}; }
    if (!current()) return denied();
    const row = remote?.ok && remote.status === 200 && remote.data?.data;
    if (row && row.course_id === courseId && valid(row.json_data)) {
      try { sessionStorage.setItem(key, JSON.stringify(row.json_data)); } catch (_) { /* opcional */ }
      return current() ? { ok: true, source: "backend", data: row.json_data } : denied();
    }
    // Solo los fallos temporales permiten utilizar fuentes locales.
    const temporary = remote && !remote.ok &&
      ![401, 403, 404].includes(remote.status) && remote.data?.code !== "COURSE_ACCESS_UNAVAILABLE" &&
      (["network", "timeout"].includes(remote.type) || (remote.type === "http" && remote.status === 503));
    if (!temporary || !current()) return denied();
    try {
      const cached = JSON.parse(sessionStorage.getItem(key));
      if (valid(cached)) return current() ? { ok: true, source: "cache", data: cached } : denied();
    } catch (_) { /* La caché es opcional. */ }
    if (!current()) return denied();
    const controller = new AbortController();
    let timer;
    try {
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("timeout")); }, timeout);
      });
      const operation = (async () => {
        const response = await fetch(localUrl, { signal: controller.signal });
        if (!response.ok) throw new Error("http");
        return response.json();
      })();
      const local = await Promise.race([operation, deadline]);
      // El fallback no se guarda: la próxima recarga vuelve a consultar el backend.
      if (valid(local) && current()) return { ok: true, source: "static", data: local };
    } catch (_) { /* Ninguna fuente disponible. */ }
    finally { clearTimeout(timer); }
    return { ok: false, source: null, data: null };
  }
  window.QuynzaCourseData = { load, valid };
})(window);
