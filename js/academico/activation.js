(function (window, document) {
    "use strict";
    function create(hooks) {
        const open = document.getElementById("activation-open"), form = document.getElementById("activation-form");
        const code = document.getElementById("activation-code"), status = document.getElementById("activation-status");
        const submit = document.getElementById("activation-submit"), cancel = document.getElementById("activation-cancel");
        let pending = false, serial = 0, retryAt = 0, retryTimer = null;
        function buttons() {
            const waiting = Date.now() < retryAt;
            submit.disabled = pending || waiting;
            cancel.disabled = pending;
            open.disabled = pending;
            form.setAttribute("aria-busy", String(pending));
            window.clearTimeout(retryTimer);
            if (waiting) retryTimer = window.setTimeout(buttons, Math.min(retryAt - Date.now(), 2147483647));
        }
        function reset() {
            ++serial;
            code.value = "";
            status.textContent = "";
            form.hidden = true;
            open.setAttribute("aria-expanded", "false");
            buttons();
        }
        open.addEventListener("click", () => {
            if (pending || !hooks.snapshot()) return;
            form.hidden = false;
            open.setAttribute("aria-expanded", "true");
            code.focus();
        });
        cancel.addEventListener("click", () => { if (!pending) { reset(); open.focus(); } });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (pending || form.hidden || Date.now() < retryAt) return;
            const before = hooks.snapshot();
            if (!before) { hooks.lost(); return; }
            const value = code.value;
            if (typeof value !== "string" || !value.trim() || new TextEncoder().encode(value).length > 256 || /[\u0000-\u001f\u007f]/.test(value)) {
                status.textContent = "El código debe contener texto, tener como máximo 256 bytes UTF-8 y no incluir caracteres de control.";
                code.focus(); return;
            }
            const turn = ++serial;
            pending = true; buttons();
            status.textContent = "Comprobando el código…";
            let sent = false, result;
            try {
                result = await window.QuynzaSession.withExclusiveSession("student", async () => {
                    if (turn !== serial || !hooks.matches(before)) return { type: "superseded" };
                    sent = true;
                    const response = await window.QuynzaAPI.request("/register?action=activate", {
                        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code: value }), includeRetryAfter: true, retryAfterMode: "activation"
                    });
                    if (turn !== serial || !hooks.matches(before)) return { type: "superseded" };
                    if (response.status === 401) hooks.unauthorized();
                    return response;
                });
            } catch (_) { result = { type: sent ? "network" : "locks-unavailable" }; }
            try {
                if (turn !== serial) return;
                if (!result || typeof result !== "object") result = { type: "unexpected" };
                if (!hooks.matches(before)) { hooks.lost(); return; }
                if (!sent) { status.textContent = "No se pudo iniciar la activación. Comprueba la sesión e inténtalo de nuevo."; return; }
                code.value = "";
                if (result.status === 401) return;
                if (result.status === 400 && result.type === "http" && result.data?.code === "INVALID_ACTIVATION_CODE") {
                    status.textContent = "El código no es válido o no está disponible."; return;
                }
                if (result.status === 409 && result.type === "http" && result.data?.code === "NO_NEW_ACCESS") {
                    status.textContent = "Ya dispones de los cursos incluidos en este producto. El código no se ha consumido."; return;
                }
                if (result.status === 429) {
                    if (Number.isInteger(result.retryAfter) && result.retryAfter > 0) {
                        const now = Date.now();
                        retryAt = result.retryAfter > Math.floor((Number.MAX_SAFE_INTEGER - now) / 1000)
                            ? Infinity : now + result.retryAfter * 1000;
                        status.textContent = "Demasiados intentos. Espera " + result.retryAfter + " segundos antes de volver a intentarlo.";
                    } else status.textContent = "Demasiados intentos. Inténtalo más tarde.";
                    return;
                }
                const confirmed = result.ok === true && result.status === 200 && result.data?.status === "activated" && Number.isSafeInteger(result.data.grantedCount) && result.data.grantedCount > 0;
                const denied = result.status === 403;
                status.textContent = "Comprobando tus cursos…";
                const refreshed = await hooks.refresh(before, confirmed ? "confirmed" : denied ? "denied" : "uncertain");
                if (turn !== serial || !refreshed) return;
                if (denied) status.textContent = "Se denegó la activación. Se ha vuelto a comprobar tu acceso.";
                else if (confirmed) status.textContent = "Activación confirmada. Tus cursos se han actualizado.";
                else if (refreshed.courseIds.some(id => !before.courseIds.includes(id))) status.textContent = "Tus derechos se han actualizado. No se pudo confirmar el consumo del código.";
                else status.textContent = "La activación sigue sin confirmarse y no se observan cursos nuevos. No se puede asegurar que el código siga disponible.";
                status.focus();
            } finally { pending = false; buttons(); }
        });
        return { reset };
    }
    window.QuynzaDashboardActivation = { create };
})(window, document);
