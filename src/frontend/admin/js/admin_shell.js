(() => {
    "use strict";
    const shell = document.getElementById("admin-shell");
    const navigation = document.getElementById("admin-navigation");
    if (!shell || !navigation) return;
    const sections = [
        ["dashboard", "Resumen", "/admin/dashboard_admin.html"],
        ["courses", "Cursos", "/admin/courses_admin.html"],
        ["students", "Estudiantes", "/admin/students_admin.html"],
        ["codes", "Códigos", "/admin/codes_admin.html"],
        ["messages", "Mensajes", "/admin/messages_admin.html"],
        ["stats", "Analítica", "/admin/stats_admin.html"]
    ];
    shell.innerHTML = '<a class="admin-skip" href="#admin-main">Saltar al contenido</a><header class="admin-header"><a class="admin-brand" href="/">QUYNZA <span>TECHNOLOGIES</span></a><span class="admin-header__label">Administración</span><div class="admin-header__actions"><span id="usuario-admin" class="admin-user"></span><a href="/">Sitio web ↗</a><button id="cerrar-sesion" type="button" class="admin-button">Cerrar sesión</button></div></header>';
    document.getElementById("cerrar-sesion").addEventListener("click", () => cerrarSesionAdmin());
    const nav = document.createElement("nav");
    nav.className = "admin-nav";
    nav.setAttribute("aria-label", "Navegación administrativa");
    const heading = document.createElement("p"); heading.className = "admin-nav__heading"; heading.textContent = "ESPACIO DE TRABAJO"; nav.appendChild(heading);
    const list = document.createElement("ul");
    sections.forEach(([key, label, href]) => {
        const item = document.createElement("li");
        const control = document.createElement(href ? "a" : "span");
        control.className = "admin-nav__item";
        control.textContent = label;
        if (href) {
            control.href = href;
            if (shell.dataset.section === key) control.setAttribute("aria-current", "page");
        } else {
            control.classList.add("admin-nav__item--upcoming");
            const badge = document.createElement("span"); badge.className = "admin-nav__badge"; badge.textContent = "Próximamente"; control.appendChild(badge);
        }
        item.appendChild(control); list.appendChild(item);
    });
    nav.appendChild(list); navigation.appendChild(nav);
})();
