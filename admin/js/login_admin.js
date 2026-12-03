document.addEventListener("readystatechange", function () {
    if (document.readyState === "complete") {
        const logueado = localStorage.getItem("logueado-admin");
        if (logueado === "true") {
            // Redirección inmediata si ya está logueado
            window.location.replace("/admin/dashboard_admin.html");
        }
    }
});

document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("login-admin-form");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();

        const username = document.getElementById("admin-usuario").value.trim();
        const password = document.getElementById("admin-contraseña").value.trim();
        const errorBox = document.getElementById("admin-login-error");

        // Validación básica
        if (username === "" || password === "") {
            errorBox.innerText = "Debe completar todos los campos.";
            return;
        }

        const button = form.querySelector('button[type="submit"]');
        if (form.dataset.pending === "true") return;
        form.dataset.pending = "true";
        const wasDisabled = button.disabled;
        button.disabled = true;
        try {
            const result = await QuynzaAPI.request("/admin/login", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password })
            });
            if (!result.ok) {
                errorBox.innerText = QuynzaAPI.errorMessage(result, false);
                return;
            }
            const data = result.data;
            if (data.success !== true || data.admin !== true ||
                typeof data.username !== "string" || !data.username.trim()) {
                errorBox.innerText = QuynzaAPI.errorMessage({ type: "unexpected" }, false);
                return;
            }
            localStorage.setItem("logueado-admin", "true");
            localStorage.setItem("admin-username", data.username);
            window.location.replace("/admin/dashboard_admin.html");
        } finally {
            form.dataset.pending = "false";
            button.disabled = wasDisabled;
        }

    });
});