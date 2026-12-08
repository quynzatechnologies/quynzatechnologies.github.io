/* Estado e interacción de la navegación académica; no carga datos ni progreso. */
(function () {
  function setOpen(li, open) {
    const button = li.querySelector(":scope > button.submenu-toggle");
    const submenu = li.querySelector(":scope > ul");
    if (!button || !submenu) return;
    if (!open && submenu.contains(document.activeElement)) button.focus();
    submenu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    li.classList.toggle("open", open);
    button.classList.toggle("open", open);
  }

  function highlight(containerId, lessonId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll("a[data-lesson]").forEach(link => {
      const active = link.dataset.lesson === lessonId;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const links = container.querySelectorAll("a[data-lesson]");
    let activeLink = null;
    links.forEach(link => { if (link.dataset.lesson === lessonId) activeLink = link; });
    if (!activeLink) return;
    container.querySelectorAll("li.has-submenu").forEach(li => setOpen(li, false));
    let li = activeLink.closest("li");
    while (li && container.contains(li)) {
      setOpen(li, true);
      li = li.parentElement.closest("li");
    }
  }

  window.QuynzaSidebarNav = { highlight };

  function init() {
    ["micropython", "iot", "logica"].forEach(course => {
      const container = document.getElementById(`aside-nav-curso-${course}-container`);
      const button = document.getElementById(`toggle-sidebar-${course}`);
      if (!container || !button || button.dataset.sidebarReady) return;
      button.dataset.sidebarReady = "true";
      button.addEventListener("click", () => {
        const collapsed = !container.classList.contains("is-collapsed");
        if (collapsed && container.contains(document.activeElement)) button.focus();
        container.classList.toggle("is-collapsed", collapsed);
        container.inert = collapsed;
        button.setAttribute("aria-expanded", String(!collapsed));
      });
      container.addEventListener("click", event => {
        const toggle = event.target.closest("button.submenu-toggle");
        if (!toggle || !container.contains(toggle)) return;
        event.preventDefault();
        event.stopPropagation();
        const li = toggle.closest("li");
        setOpen(li, toggle.getAttribute("aria-expanded") !== "true");
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
