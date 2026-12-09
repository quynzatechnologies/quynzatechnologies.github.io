(function (window, document) {
  "use strict";

  // El conjunto contable procede del currículo, no del orden de navegación.
  function lessonIds(nodes) {
    const ids = new Set();
    function visit(node) {
      if (!node || typeof node !== "object" || node.enabled === false) return;
      if (node.archivo && typeof node.id === "string" && node.id) ids.add(node.id);
      if (Array.isArray(node.items)) node.items.forEach(visit);
    }
    if (Array.isArray(nodes)) nodes.forEach(visit);
    return ids;
  }
  function summarize(nodes, completed) {
    const ids = lessonIds(nodes);
    let count = 0;
    for (const id of ids) if (completed.has(id)) count++;
    return { completed: count, total: ids.size, percent: ids.size ? Math.round(count * 100 / ids.size) : 0 };
  }
  function status(st) {
    const messages = [];
    if (st.remoteReadFailed) messages.push("No se pudo leer el progreso del servidor");
    if (Object.keys(st.pendientes).length) messages.push("Cambios pendientes de sincronización");
    else if (st.syncUnconfirmed && !st.remoteReadFailed) messages.push("Sincronización no confirmada");
    if (st.localStorageFailed) messages.push("Almacenamiento local no disponible");
    return messages.length ? messages.join(" · ") + "." : "Progreso confirmado con el servidor.";
  }
  const mounts = new WeakMap();
  function mount(courseId, structure, container, highlight) {
    const previous = mounts.get(container);
    if (previous) previous();
    const expected = window.ProgresoState.getState(courseId);
    const aside = container.querySelector(".sidebar");
    const root = aside && aside.querySelector("ul.current");
    if (!expected || !root) return;
    const panel = document.createElement("section");
    panel.className = "academic-progress";
    panel.setAttribute("aria-label", "Progreso del curso");
    const title = document.createElement("strong"); title.textContent = "Progreso del curso";
    const detail = document.createElement("p"); detail.className = "academic-progress__detail";
    const bar = document.createElement("progress"); bar.max = 100; bar.setAttribute("aria-label", "Progreso del curso");
    const sync = document.createElement("p"); sync.className = "academic-progress__status";
    panel.append(title, detail, bar, sync);
    aside.insertBefore(panel, root);
    const modules = [];
    structure.forEach((node, index) => {
      if (!Array.isArray(node.items) || !node.items.length || !root.children[index]) return;
      const counter = document.createElement("span"); counter.className = "academic-progress__module";
      root.children[index].appendChild(counter);
      modules.push({ node, counter });
    });
    function refresh() {
      const st = window.ProgresoState.getState(courseId);
      if (!st || st !== expected) {
        detail.textContent = "Progreso no disponible."; sync.textContent = ""; bar.hidden = true;
        modules.forEach(({ counter }) => { counter.textContent = ""; });
        return;
      }
      const known = !st.remoteReadFailed;
      const summary = summarize(structure, st.completadas);
      detail.textContent = !known ? "Progreso no disponible." : summary.total ?
        `${summary.percent}% · ${summary.completed} de ${summary.total} lecciones completadas` : "Sin lecciones en el currículo.";
      bar.hidden = !known || !summary.total;
      if (!bar.hidden) bar.value = summary.percent;
      sync.textContent = status(st);
      modules.forEach(({ node, counter }) => {
        const count = summarize([node], st.completadas);
        counter.textContent = known && count.total ? `${count.completed}/${count.total}` : "";
        if (counter.textContent) counter.setAttribute("aria-label", `${count.completed} de ${count.total} lecciones completadas en ${node.titulo}`);
        else counter.removeAttribute("aria-label");
      });
      if (typeof highlight === "function") highlight();
      const button = document.getElementById("btn-completar");
      if (button && button.dataset.lesson) {
        const done = st.completadas.has(button.dataset.lesson);
        button.classList.toggle("is-completed", done);
        button.classList.toggle("is-pending", !done);
        button.textContent = done ? "✓ Completado (desmarcar)" : "○ Marcar como completado";
      }
    }
    const unsubscribe = window.ProgresoState.subscribe(changed => { if (changed === courseId) refresh(); });
    mounts.set(container, () => { unsubscribe(); panel.remove(); modules.forEach(({ counter }) => counter.remove()); });
    refresh();
  }
  window.QuynzaAcademicProgress = { mount, summarize };
})(window, document);
