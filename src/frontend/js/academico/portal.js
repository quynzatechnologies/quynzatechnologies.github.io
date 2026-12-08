(function (window, document) {
    "use strict";
    const role = "student";
    const form = document.getElementById("portal-login");
    const username = document.getElementById("portal-username");
    const password = document.getElementById("portal-password");
    const submit = form.querySelector('button[type="submit"]');
    const courses = document.getElementById("portal-courses");
    const cards = [...courses.querySelectorAll("[data-course]")];
    const intro = document.getElementById("portal-course-intro");
    const empty = document.getElementById("portal-empty");
    const status = document.getElementById("portal-status");
    const retry = document.getElementById("portal-retry");
    const logout = document.getElementById("portal-logout");
    const layout = document.getElementById("portal-login-layout");
    const academicHeader = document.getElementById("academic-header");
    const publicHeader = document.getElementById("portal-public-header");
    const publicFooter = document.getElementById("portal-public-footer");
    let pending = false, revision = 0, identity = null, expiryTimer = null, dashboard = null;
    // La URL solo informa del resultado comunicado por el cierre; nunca modifica la sesión.
    let logoutNotice = null;
    if (window.location.search && window.URLSearchParams && window.history) {
        const params = new window.URLSearchParams(window.location.search);
        const reported = params.get("logout");
        if (reported === "confirmed" || reported === "uncertain") {
            logoutNotice = reported;
            params.delete("logout");
            const query = params.toString();
            try {
                window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
            } catch (_) { /* El aviso no debe impedir la comprobación de sesión. */ }
        }
    }
    function logoutMessage(notice, blocked) {
        if (notice === "uncertain") return "No se pudo confirmar el cierre remoto de la sesión académica. Inicia sesión para continuar.";
        if (notice === "confirmed") return blocked
            ? "Se informó un cierre confirmado. La sesión sigue bloqueada; inicia sesión para continuar."
            : "Se informó un cierre de sesión confirmado. Inicia sesión para continuar.";
        return blocked ? "La sesión está bloqueada; si intentaste cerrarla, puede que el cierre remoto no se haya confirmado. Inicia sesión para continuar." : "Inicia sesión para acceder a tus cursos.";
    }

    function clearView() {
        identity = null;
        if (dashboard) dashboard.stop();
        dashboard = null;
        window.clearTimeout(expiryTimer);
        courses.hidden = true;
        academicHeader.hidden = true;
        publicHeader.hidden = false;
        publicFooter.hidden = false;
        layout.hidden = false;
        cards.forEach(card => { card.hidden = true; });
    }
    function message(text, canRetry) {
        status.textContent = text;
        retry.hidden = !canRetry;
    }
    function loginView(text, canRetry) {
        clearView();
        layout.hidden = false;
        form.hidden = false;
        message(text, canRetry);
    }
    function busy(value) {
        pending = value;
        submit.disabled = value;
        retry.disabled = value;
        logout.disabled = value;
        form.setAttribute("aria-busy", String(value));
    }
    function errorText(result) {
        return window.QuynzaAPI && typeof window.QuynzaAPI.errorMessage === "function"
            ? window.QuynzaAPI.errorMessage(result, false)
            : "No se pudo comprobar la sesión. Inténtalo nuevamente.";
    }
    function current(result) {
        const generation = window.QuynzaSession.generation(role);
        return !window.QuynzaSession.isBlocked(role) && generation.ok && generation.value === result.generation &&
            Number.isFinite(Date.parse(result.expiresAt)) && Date.parse(result.expiresAt) > Date.now();
    }
    function expire() {
        if (!identity) return;
        const remaining = Date.parse(identity.expiresAt) - Date.now();
        if (remaining <= 0 || !current(identity)) {
            ++revision;
            window.QuynzaSession.invalidate(role);
            loginView("La sesión ha finalizado o ha cambiado. Inicia sesión para continuar.", false);
            return;
        }
        expiryTimer = window.setTimeout(expire, Math.min(remaining, 2147483647));
    }
    function showSession(result) {
        if (!current(result)) {
            loginView("La sesión ha cambiado. Vuelve a comprobarla o inicia sesión nuevamente.", true);
            return;
        }
        identity = result;
        let count = 0;
        cards.forEach(card => {
            const allowed = result.courseIds.includes(card.dataset.course);
            card.hidden = !allowed;
            if (allowed) ++count;
        });
        intro.hidden = count === 0;
        empty.hidden = result.courseIds.length !== 0;
        form.hidden = true;
        layout.hidden = true;
        courses.hidden = false;
        publicHeader.hidden = true;
        publicFooter.hidden = true;
        academicHeader.hidden = false;
        message("Sesión académica verificada.", false);
        dashboard = window.QuynzaAcademicDashboard.create(result, cards, reason => {
            ++revision;
            window.QuynzaSession.invalidate(role);
            loginView(reason === "rights" ? "No se pudo confirmar el acceso a un curso. Vuelve a comprobar la sesión." : "La sesión ha finalizado o ha cambiado. Inicia sesión para continuar.", reason === "rights");
        });
        dashboard.start();
        expire();
    }
    async function check() {
        if (pending) return;
        const turn = ++revision;
        const notice = logoutNotice;
        logoutNotice = null;
        clearView();
        form.hidden = true;
        message("Comprobando la sesión académica…", false);
        busy(true);
        try {
            if (window.QuynzaSession.isBlocked(role)) {
                loginView(logoutMessage(notice, true), false);
                return;
            }
            const result = await window.QuynzaSession.getSession(role);
            if (turn !== revision) return;
            if (window.QuynzaSession.isBlocked(role)) loginView(logoutMessage(notice, true), false);
            else if (result.ok) showSession(result);
            else if (result.type === "absent") loginView(logoutMessage(notice, false), false);
            else loginView(errorText(result), true);
        } catch (_) {
            if (turn === revision) loginView("No se pudo comprobar la sesión. Inténtalo nuevamente.", true);
        } finally { busy(false); }
    }
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (pending) return;
        const turn = ++revision;
        const credentials = { username: username.value, password: password.value };
        busy(true);
        message("Iniciando sesión y verificando tus cursos…", false);
        try {
            const result = await window.QuynzaSession.login(role, credentials);
            if (turn !== revision) return;
            if (!result.ok) { loginView(errorText(result), true); return; }
            const confirmed = await window.QuynzaSession.getSession(role);
            if (turn !== revision) return;
            if (!confirmed.ok) { loginView(errorText(confirmed), true); return; }
            if (confirmed.user.id !== result.user.id || confirmed.user.username !== result.user.username) {
                loginView("La sesión ha cambiado. Vuelve a comprobarla.", true); return;
            }
            showSession(confirmed);
            if (!courses.hidden) document.getElementById("dashboard-title").focus();
        } catch (_) {
            if (turn === revision) loginView("No se pudo confirmar el ingreso. Inténtalo nuevamente.", true);
        } finally { password.value = ""; busy(false); }
    });
    logout.addEventListener("click", async () => {
        if (pending) return;
        const turn = ++revision;
        clearView();
        form.hidden = true;
        message("Cerrando la sesión académica…", false);
        busy(true);
        let confirmed = false;
        try {
            window.QuynzaSession.block(role);
            const result = await window.QuynzaSession.logout(role);
            confirmed = result.ok && result.remoteRevoked === true;
        } catch (_) { /* El cierre remoto sigue sin confirmarse. */ }
        finally {
            if (turn === revision) {
                loginView(confirmed ? "Sesión académica cerrada." : "No se pudo confirmar el cierre remoto de la sesión académica. Inicia sesión para continuar.", false);
                status.focus();
            }
            busy(false);
        }
    });
    retry.addEventListener("click", check);
    courses.addEventListener("click", event => {
        if (event.target.closest("a") && (!identity || !current(identity))) {
            event.preventDefault();
            ++revision;
            window.QuynzaSession.invalidate(role);
            loginView("La sesión ha finalizado o ha cambiado. Inicia sesión para continuar.", false);
        }
    });
    window.addEventListener("storage", event => {
        if ((event.key === "quynza-logout-blocked-" + role || event.key === "quynza-session-generation-" + role) && event.oldValue !== event.newValue) {
            ++revision;
            window.QuynzaSession.invalidate(role);
            loginView("La sesión ha cambiado. Vuelve a comprobarla o inicia sesión nuevamente.", true);
        }
    });
    window.addEventListener("pagehide", () => { ++revision; clearView(); form.hidden = true; if (window.QuynzaSession) window.QuynzaSession.invalidate(role); });
    window.addEventListener("pageshow", event => { if (event.persisted) window.location.reload(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && identity) check(); });
    check();
})(window, document);
