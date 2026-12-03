document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("login-admin-form");
    let submitted = false;
    QuynzaSession.getSession("admin").then(result => {
        if (submitted) return;
        if (result.ok) window.location.replace("/admin/dashboard_admin.html");
        else if (result.type !== "absent" && result.type !== "superseded")
            document.getElementById("admin-login-error").innerText = QuynzaAPI.errorMessage(result, false);
    });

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
        submitted = true;
        form.dataset.pending = "true";
        const wasDisabled = button.disabled;
        button.disabled = true;
        try {
            const result = await QuynzaSession.login("admin", { username, password });
            if (!result.ok) { errorBox.innerText = QuynzaAPI.errorMessage(result, false); return; }
            window.location.replace("/admin/dashboard_admin.html");
        } finally {
            form.dataset.pending = "false";
            button.disabled = wasDisabled;
        }

    });
});