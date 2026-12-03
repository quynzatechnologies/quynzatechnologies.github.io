(function (window) {
  "use strict";
  function valid(data) {
    function node(n) {
      return n && typeof n === "object" && !Array.isArray(n) &&
        typeof n.id === "string" && n.id.length > 0 && typeof n.titulo === "string" &&
        (typeof n.archivo === "string" && n.archivo.length > 0) &&
        (n.items === undefined || (Array.isArray(n.items) && n.items.every(node)));
    }
    return !!data && typeof data === "object" && !Array.isArray(data) &&
      Array.isArray(data.estructura) && data.estructura.length > 0 && data.estructura.every(node) &&
      data.estructura.some(n => n.id === "inicio");
  }
  async function load(courseId, localUrl, timeout = 5000) {
    const key = "course_json_" + courseId;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key));
      if (valid(cached)) return { ok: true, source: "cache", data: cached };
    } catch (_) { /* La caché es opcional. */ }
    let remote;
    try {
      remote = await window.QuynzaAPI.request(
        "/admin/courses?action=get&course_id=" + encodeURIComponent(courseId), { timeout }
      );
    } catch (_) { remote = null; }
    const data = remote?.ok && remote.data?.data?.json_data;
    if (valid(data)) {
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch (_) { /* opcional */ }
      return { ok: true, source: "backend", data };
    }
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
      if (valid(local)) return { ok: true, source: "static", data: local };
    } catch (_) { /* Ninguna fuente disponible. */ }
    finally { clearTimeout(timer); }
    return { ok: false, source: null, data: null };
  }
  window.QuynzaCourseData = { load, valid };
})(window);
