(function (window, document) {
    "use strict";
    const role = "student";
    const form = document.getElementById("portal-login");
    const username = document.getElementById("portal-username");
    const password = document.getElementById("portal-password");
    const submit = form.querySelector('button[type="submit"]');
    const register = document.getElementById("portal-register");
    const registerSubmit = register.querySelector('button[type="submit"]');
    const registerCourse = document.getElementById("portal-register-course");
    const registerCode = document.getElementById("portal-register-code");
    const registerUsername = document.getElementById("portal-register-username");
    const registerPassword = document.getElementById("portal-register-password");
    const registerConfirm = document.getElementById("portal-register-confirm");
    const showRegister = document.getElementById("portal-show-register");
    const showLogin = document.getElementById("portal-show-login");
    const legacy = document.getElementById("portal-legacy");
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
    let pending = false, revision = 0, identity = null, expiryTimer = null, dashboard = null, activation = null;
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
        if (activation) activation.reset();
        identity = null;
        if (dashboard) dashboard.stop();
        dashboard = null;
        window.clearTimeout(expiryTimer);
        courses.hidden = true;
        academicHeader.hidden = true;
        publicHeader.hidden = false;
        publicFooter.hidden = false;
        layout.hidden = false;
        legacy.hidden = false;
        cards.forEach(card => { card.hidden = true; });
    }
    function clearRegistrationSecrets() {
        registerPassword.value = "";
        registerConfirm.value = "";
    }
    function message(text, canRetry) {
        status.textContent = text;
        retry.hidden = !canRetry;
    }
    function loginView(text, canRetry) {
        clearView();
        layout.hidden = false;
        register.hidden = true;
        clearRegistrationSecrets();
        form.hidden = false;
        message(text, canRetry);
    }
    function busy(value) {
        pending = value;
        submit.disabled = value;
        registerSubmit.disabled = value;
        showRegister.disabled = value;
        showLogin.disabled = value;
        retry.disabled = value;
        logout.disabled = value;
        form.setAttribute("aria-busy", String(value));
        register.setAttribute("aria-busy", String(value));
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
        if (dashboard) dashboard.stop();
        dashboard = null;
        window.clearTimeout(expiryTimer);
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
        register.hidden = true;
        clearRegistrationSecrets();
        layout.hidden = true;
        legacy.hidden = true;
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
        register.hidden = true;
        clearRegistrationSecrets();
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
        if (pending || form.hidden) return;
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
    showRegister.addEventListener("click", () => {
        if (pending || form.hidden) return;
        ++revision;
        password.value = "";
        form.hidden = true;
        register.hidden = false;
        message("Completa los datos para crear tu cuenta académica.", false);
        registerCourse.focus();
    });
    showLogin.addEventListener("click", () => {
        if (pending || register.hidden) return;
        ++revision;
        clearRegistrationSecrets();
        register.hidden = true;
        form.hidden = false;
        message("Inicia sesión para acceder a tus cursos.", false);
        username.focus();
    });
    register.addEventListener("submit", async event => {
        event.preventDefault();
        if (pending || register.hidden) return;
        const course_id = registerCourse.value, code = registerCode.value;
        const registrationUsername = registerUsername.value, registrationPassword = registerPassword.value;
        const encoder = new TextEncoder();
        const bytes = value => encoder.encode(value).length;
        const hasControls = value => /[\u0000-\u001f\u007f]/.test(value);
        let invalid = null, explanation = "";
        if (!["logica", "micropython", "iot"].includes(course_id)) { invalid = registerCourse; explanation = "Selecciona un curso."; }
        else if (!code.trim() || bytes(code) > 256 || hasControls(code)) { invalid = registerCode; explanation = "El código debe contener texto, tener como máximo 256 bytes UTF-8 y no incluir caracteres de control."; }
        else if (!registrationUsername.trim() || bytes(registrationUsername) > 128 || hasControls(registrationUsername)) { invalid = registerUsername; explanation = "El usuario debe contener texto, tener como máximo 128 bytes UTF-8 y no incluir caracteres de control."; }
        else if (!registrationPassword.trim() || bytes(registrationPassword) < 8 || bytes(registrationPassword) > 72 || hasControls(registrationPassword)) { invalid = registerPassword; explanation = "La contraseña debe contener texto, tener entre 8 y 72 bytes UTF-8 y no incluir caracteres de control."; }
        else if (registrationPassword !== registerConfirm.value) { invalid = registerConfirm; explanation = "Las contraseñas no coinciden."; }
        if (invalid) { message(explanation, false); status.focus(); return; }
        const turn = ++revision;
        busy(true);
        message("Creando la cuenta académica…", false);
        try {
            const result = await window.QuynzaAPI.request("/register", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, username: registrationUsername, password: registrationPassword, course_id })
            });
            if (turn !== revision) return;
            if (result.ok && result.status === 200 && result.data && result.data.message === "Usuario registrado con éxito") {
                username.value = registrationUsername;
                registerCode.value = "";
                registerUsername.value = "";
                registerCourse.value = "";
                loginView("Cuenta creada con éxito. Inicia sesión con tu usuario y contraseña.", false);
                status.focus();
            } else {
                const knownFailure = !result.ok && (result.type !== "http" || [400, 409, 429].includes(result.status) || result.status >= 500);
                message(window.QuynzaAPI.errorMessage(knownFailure ? result : { type: "unexpected" }, true), false);
                status.focus();
            }
        } catch (_) {
            if (turn === revision) {
                message(window.QuynzaAPI.errorMessage({ type: "unexpected" }, true), false);
                status.focus();
            }
        } finally { clearRegistrationSecrets(); busy(false); }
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
    window.addEventListener("pagehide", () => { ++revision; clearView(); form.hidden = true; register.hidden = true; password.value = ""; clearRegistrationSecrets(); if (window.QuynzaSession) window.QuynzaSession.invalidate(role); });
    window.addEventListener("pageshow", event => { if (event.persisted) window.location.reload(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && identity) check(); });
    if (window.QuynzaDashboardActivation) activation = window.QuynzaDashboardActivation.create({
        snapshot() {
            const verified = window.QuynzaSession.identity(role);
            if (!identity || !current(identity) || !verified || verified.role !== role ||
                verified.user.id !== identity.user.id || verified.user.username !== identity.user.username ||
                verified.expiresAt !== identity.expiresAt || verified.courseIds.length !== identity.courseIds.length ||
                !identity.courseIds.every(id => verified.courseIds.includes(id))) return null;
            return { ...identity, user: { ...identity.user }, courseIds: [...identity.courseIds], revision };
        },
        matches(before) {
            const now = this.snapshot();
            return !!now && now.revision === before.revision && now.generation === before.generation &&
                now.user.id === before.user.id && now.user.username === before.user.username &&
                now.expiresAt === before.expiresAt && now.courseIds.length === before.courseIds.length &&
                before.courseIds.every(id => now.courseIds.includes(id));
        },
        lost() {
            ++revision; window.QuynzaSession.invalidate(role);
            loginView("La sesión ha finalizado o ha cambiado. Vuelve a comprobarla.", true); status.focus();
        },
        unauthorized() {
            ++revision; window.QuynzaSession.invalidate(role);
            loginView("La sesión no es válida. Vuelve a comprobarla o inicia sesión nuevamente.", true); status.focus();
        },
        async refresh(before, outcome) {
            if (!this.matches(before)) { this.lost(); return null; }
            if (dashboard) dashboard.stop();
            dashboard = null;
            courses.hidden = true;
            let result;
            try { result = await window.QuynzaSession.getSession(role); }
            catch (_) { result = { ok: false, type: "network" }; }
            if (revision !== before.revision) return null;
            const verified = window.QuynzaSession.identity(role);
            if (!result || !result.ok || !current(result) || result.generation !== before.generation ||
                result.user.id !== before.user.id || result.user.username !== before.user.username ||
                !verified || verified.role !== role || verified.user.id !== result.user.id ||
                verified.user.username !== result.user.username || verified.expiresAt !== result.expiresAt ||
                !Array.isArray(verified.courseIds) || verified.courseIds.length !== result.courseIds.length ||
                !result.courseIds.every(id => verified.courseIds.includes(id))) {
                ++revision; window.QuynzaSession.invalidate(role);
                const prefix = outcome === "confirmed" ? "La activación se confirmó, pero no se pudieron actualizar tus cursos. " :
                    outcome === "uncertain" ? "La activación no se confirmó y no se pudieron comprobar tus cursos. " : "Se denegó la activación y no se pudo comprobar tu acceso. ";
                loginView(prefix + "Comprueba la sesión antes de volver a activar cursos.", true); status.focus();
                return null;
            }
            showSession(result);
            return courses.hidden ? null : result;
        }
    });
    check();
})(window, document);
