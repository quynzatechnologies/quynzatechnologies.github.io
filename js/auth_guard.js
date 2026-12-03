(function (window, document) {
    "use strict";
    const role = document.documentElement.dataset.authRole || "admin";
    const login = document.documentElement.dataset.authLogin || "/admin/login_admin.html";
    let identity = null, revision = 0, checking = null, redirected = false, initialized = false, retired = false;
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
        if (initialized) retired = true;
        ++revision;
        identity = null;
        window.QuynzaSession.invalidate(role);
        show(message || "Comprobando la sesión…", false);
    }
    function redirect() {
        if (!redirected) { redirected = true; window.location.replace(login); }
    }
    async function check() {
        if (retired) return;
        if (initialized) { block("La sesión ha cambiado. Inicie sesión nuevamente."); redirect(); return; }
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
                const generation = window.QuynzaSession.generation(role);
                if (!generation.ok || generation.value !== result.generation) {
                    block("La sesión ha cambiado. Inicie sesión nuevamente."); retired = true; redirect(); return;
                }
                identity = result; initialized = true;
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
    function authorized() {
        if (!identity || retired) return false;
        const current = window.QuynzaSession.generation(role);
        if (!current.ok || current.value !== identity.generation || window.QuynzaSession.isBlocked(role)) {
            retired = true; block("La sesión ha cambiado. Inicie sesión nuevamente."); redirect();
            return false;
        }
        return true;
    }
    async function request(path, options = {}) {
        if (!authorized()) return { ok: false, type: "blocked" };
        return window.QuynzaSession.withSharedSession(role, async () => {
            if (!authorized()) return { ok: false, type: "blocked" };
            const current = revision;
            const result = await window.QuynzaAPI.request(path, { ...options, credentials: "include" });
            if (current !== revision || !authorized()) return { ok: false, type: "blocked" };
            if (result.status === 401) { retired = true; block("La sesión ha finalizado."); redirect(); }
            else if (result.status === 403) { retired = true; block("Acceso denegado."); }
            return result;
        });
    }
    document.addEventListener("DOMContentLoaded", () => {
        document.getElementById("auth-guard-retry").addEventListener("click", check);
        check();
    });
    window.addEventListener("storage", event => {
        if ((event.key === "quynza-logout-blocked-" + role && event.oldValue !== event.newValue) ||
            (event.key === "quynza-session-generation-" + role && event.oldValue !== event.newValue)) {
            retired = true; block("La sesión ha cambiado. Inicie sesión nuevamente."); redirect();
        }
    });
    window.addEventListener("pagehide", () => { retired = true; block(); });
    window.addEventListener("pageshow", event => {
        if (event.persisted) { retired = true; block(); window.location.reload(); }
    });
    window.QuynzaAuthGuard = { ready: () => ready, check, request, block, identity: () => authorized() ? identity : null, isAuthorized: authorized };
})(window, document);
