$(document).ready(function () {

    /* ============================================================
       AUTO-REDIRECCIÓN SI YA ESTÁ LOGUEADO (CURSO MICROPYTHON)
       ============================================================ */
    document.addEventListener("readystatechange", function() {
        if (document.readyState === "complete") {
            const logueado = localStorage.getItem("logueado-micropython");
            if (logueado === "true") {
                window.location.href = "/products/curso_micropython/contenido/";
            }
        }
    });


    /* ============================================================
       LOGIN DE USUARIO (CURSO MICROPYTHON)
       ============================================================ */
    $("#login-form-micropython").on("submit", async function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();

        const username = $("#usuario").val();
        const password = $("#contraseña").val();

        const button = this.querySelector('button[type="submit"]');
        if (this.dataset.pending === "true") return false;
        this.dataset.pending = "true";
        const wasDisabled = button.disabled;
        button.disabled = true;
        try {
            const result = await QuynzaAPI.request("/login", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password })
            });
            if (!result.ok) {
                alert(QuynzaAPI.errorMessage(result, false));
                return false;
            }
            const user = result.data.user;
            if (!user || (typeof user.id !== "string" && typeof user.id !== "number") ||
                String(user.id).trim() === "" || typeof user.username !== "string" || !user.username.trim()) {
                alert(QuynzaAPI.errorMessage({ type: "unexpected" }, false));
                return false;
            }
            localStorage.setItem("micropython_user_id", user.id);
            localStorage.setItem("micropython_username", user.username);
            localStorage.setItem("logueado-micropython", "true");
            alert("Inicio de sesión exitoso");
            window.location.href = "/products/curso_micropython/contenido/";
        } finally {
            this.dataset.pending = "false";
            button.disabled = wasDisabled;
        }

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

        const button = this.querySelector('button[type="submit"]');
        if (this.dataset.pending === "true") return false;
        this.dataset.pending = "true";
        const wasDisabled = button.disabled;
        button.disabled = true;
        try {
            const result = await QuynzaAPI.request("/register", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, username, password })
            });
            if (!result.ok) {
                alert("❌ " + QuynzaAPI.errorMessage(result, true));
            } else if (result.data.message !== "Usuario registrado con éxito") {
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
