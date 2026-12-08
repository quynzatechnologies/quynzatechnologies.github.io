$(document).ready(function () {

    const logout = new URLSearchParams(window.location.search).get("logout");
    if (logout === "confirmed") alert("Sesión académica cerrada.");
    else if (logout === "uncertain") alert("No se pudo confirmar el cierre remoto de la sesión académica. Inicia sesión para continuar.");

    let submitted = false;
    QuynzaSession.getSession("student").then(result => {
        if (submitted) return;
        if (result.ok && !QuynzaSession.isBlocked("student") && result.courseIds.includes("micropython")) window.location.href = "/products/curso_micropython/contenido/";
        else if (result.ok && !QuynzaSession.isBlocked("student")) alert("Esta cuenta no tiene acceso al curso. Puedes iniciar sesión con otra cuenta.");
        else if (!result.ok && result.type !== "absent" && result.type !== "superseded") alert(QuynzaAPI.errorMessage(result, false));
    });
    $("#login-form-micropython").on("submit", async function (e) {
        e.preventDefault(); e.stopImmediatePropagation();
        const username = $("#usuario").val(), password = $("#contraseña").val();
        const button = this.querySelector('button[type="submit"]');
        if (this.dataset.pending === "true") return false;
        submitted = true; this.dataset.pending = "true";
        const wasDisabled = button.disabled; button.disabled = true;
        try {
            const result = await QuynzaSession.login("student", { username, password });
            if (!result.ok) { alert(QuynzaAPI.errorMessage(result, false)); return false; }
            if (!result.courseIds.includes("micropython")) { alert("Esta cuenta no tiene acceso al curso. Puedes iniciar sesión con otra cuenta."); return false; }
            alert("Inicio de sesión exitoso");
            window.location.href = "/products/curso_micropython/contenido/";
        } finally { this.dataset.pending = "false"; button.disabled = wasDisabled; }
        return false;
    });

    /* ============================================================
       REGISTRO DE NUEVO USUARIO
       ============================================================ */
    $("#register-form").on("submit", async function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const code = $("#code").val();
        const username = $("#new-usuario").val();
        const password = $("#new-contraseña").val();

        const bytes = value => typeof value === "string" ? new TextEncoder().encode(value).length : 0;
        if (typeof code !== "string" || !code.trim() || typeof username !== "string" || !username.trim() || typeof password !== "string" || !password.trim() || bytes(password) < 8 || bytes(password) > 72) {
            alert("Los datos de registro no son válidos. Revisa los campos."); return false;
        }
        const button = this.querySelector('button[type="submit"]');
        if (this.dataset.pending === "true") return false;
        this.dataset.pending = "true";
        const wasDisabled = button.disabled;
        button.disabled = true;
        try {
            const result = await QuynzaAPI.request("/register", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, username, password, course_id: "micropython" })
            });
            if (!result.ok) {
                alert("❌ " + QuynzaAPI.errorMessage(result, true));
            } else if (result.status !== 200 || result.data.message !== "Usuario registrado con éxito") {
                alert(QuynzaAPI.errorMessage({ type: "unexpected" }, true));
            } else {
                alert("✅ Usuario registrado con éxito");
            }
        } finally {
            this.dataset.pending = "false";
            button.disabled = wasDisabled;
        }

        return false;
    });

});
