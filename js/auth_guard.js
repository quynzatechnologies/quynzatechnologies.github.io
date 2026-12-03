(function (window, document) {
    "use strict";
    const role = document.documentElement.dataset.authRole || "admin";
    const login = document.documentElement.dataset.authLogin || "/admin/login_admin.html";
    let identity = null, revision = 0, checking = null, redirected = false;
    let resolveReady;
    const ready = new Promise(resolve => { resolveReady = resolve; });

    function show(message, retry) {
        const content = document.getElementById("all");
        const panel = document.getElementById("auth-guard-status");
        if (content) content.hidden = true;
        if (panel) {
            panel.hidden = false;
            document.getElementById("auth-guard-message").textContent = message;
            document.getElementById("auth-guard-retry").hidden = !retry;
        }
    }
    function block(message) {
        ++revision;
        identity = null;
        window.QuynzaSession.invalidate(role);
        show(message || "Comprobando la sesión…", false);
    }
    function redirect() {
        if (!redirected) { redirected = true; window.location.replace(login); }
    }
    async function check() {
        if (checking) return checking;
        block();
        const current = revision;
        checking = (async () => {
            if (window.QuynzaSession.isBlocked(role)) {
                show("Inicie sesión para continuar.", false); redirect(); return;
            }
            const result = await window.QuynzaSession.getSession(role);
            if (current !== revision) return;
            if (window.QuynzaSession.isBlocked(role)) { block("Inicie sesión para continuar."); redirect(); return; }
            if (result.ok) {
                identity = result;
                document.getElementById("auth-guard-status").hidden = true;
                document.getElementById("all").hidden = false;
                resolveReady(result);
            } else if (result.type === "absent") {
                block("La sesión ha finalizado."); redirect();
            } else if (result.type === "denied") {
                show("Acceso denegado.", false);
            } else {
                show("No se pudo comprobar la sesión. Inténtelo nuevamente.", true);
            }
        })().finally(() => { checking = null; });
        return checking;
    }
    async function request(path, options = {}) {
        if (!identity) return { ok: false, type: "blocked" };
        if (window.QuynzaSession.isBlocked(role)) {
            block("Inicie sesión para continuar."); redirect();
            return { ok: false, type: "blocked" };
        }
        const current = revision;
        const result = await window.QuynzaAPI.request(path, { ...options, credentials: "include" });
        if (current !== revision || !identity || window.QuynzaSession.isBlocked(role)) return { ok: false, type: "blocked" };
        if (result.status === 401) { block("La sesión ha finalizado."); redirect(); }
        else if (result.status === 403) { block("Acceso denegado."); }
        return result;
    }
    document.addEventListener("DOMContentLoaded", () => {
        document.getElementById("auth-guard-retry").addEventListener("click", check);
        check();
    });
    window.addEventListener("storage", event => {
        if (event.key === "quynza-logout-blocked-" + role && event.newValue !== null) {
            block("La sesión se ha cerrado en otra pestaña."); redirect();
        }
    });
    window.addEventListener("pagehide", () => block());
    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            if (checking) checking.finally(check);
            else check();
        }
    });
    window.QuynzaAuthGuard = { ready: () => ready, check, request, block, identity: () => identity, isAuthorized: () => !!identity };
})(window, document);
