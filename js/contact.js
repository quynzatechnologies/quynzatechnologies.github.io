(function () {
    "use strict";
    const form = document.getElementById("contact-form");
    const response = document.getElementById("contact-response");
    const button = document.getElementById("contact-submit-btn");
    const requiredIds = ["hp", "name", "email", "phone", "company", "subject", "message", "privacy"];
    if (!form || !response || !button || requiredIds.some(id => !document.getElementById(id)) ||
        !window.QuynzaAPI || typeof window.QuynzaAPI.request !== "function" || typeof TextEncoder !== "function") return;
    const controls = /[\u0000-\u001f\u007f-\u009f]/;
    const messageControls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
    const subjects = new Set(["soporte", "cotizacion", "capacitacion", "cursos", "otro"]);
    let inFlight = false, blockedUntil = 0;
    const uncertain = "No se confirmó la recepción. El mensaje podría haberse recibido; evita repetir el envío inmediatamente.";

    function show(message, kind) {
        response.textContent = "";
        const alert = document.createElement("div");
        alert.className = "alert alert-" + kind;
        alert.textContent = message;
        response.appendChild(alert);
    }
    function validEmail(email) {
        const parts = email.split("@");
        if (email.length > 254 || parts.length !== 2) return false;
        const [local, domain] = parts;
        if (local.length > 64 || !/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(local)) return false;
        const labels = domain.split(".");
        return domain.length <= 253 && labels.length >= 2 && labels.every(label => label.length <= 63 && /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label));
    }
    function validate(raw) {
        for (const key of ["name", "email", "phone", "company", "subject", "source_page", "hp"]) {
            if (controls.test(raw[key])) return "Revisa los caracteres de los campos.";
        }
        if (messageControls.test(raw.message) || /\r(?!\n)/.test(raw.message)) return "Revisa los caracteres del mensaje.";
        const d = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]));
        if (d.name.length < 3 || d.name.length > 80) return "El nombre debe tener entre 3 y 80 caracteres.";
        if (!validEmail(d.email)) return "Ingresa un correo electrónico válido.";
        if (d.phone && (d.phone.length < 7 || d.phone.length > 20 || !/^\+?[0-9][0-9 ()-]*$/.test(d.phone) || (d.phone.match(/[0-9]/g) || []).length < 7)) return "Ingresa un teléfono válido.";
        if (d.company.length > 80) return "La empresa debe tener como máximo 80 caracteres.";
        if (!subjects.has(d.subject)) return "Selecciona un motivo de contacto válido.";
        if (d.message.length < 10 || d.message.length > 2000) return "El mensaje debe tener entre 10 y 2000 caracteres.";
        if (d.privacyAccepted !== true) return "Debes aceptar la política de tratamiento de datos.";
        const path = d.source_page;
        if (path && (path.length > 256 || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[?#%]/.test(path) || path.split("/").some(part => part === "." || part === ".."))) return "No se pudo identificar la página de origen.";
        return null;
    }
    function previousDeadline() {
        try {
            const value = Number(localStorage.getItem("last_contact_time"));
            if (Number.isFinite(value) && value > 0 && value <= Date.now()) return value + 30000;
        } catch (_) { /* almacenamiento opcional */ }
        return 0;
    }
    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (inFlight) return;
        response.textContent = "";
        if (document.getElementById("hp").value !== "") return;
        const remaining = Math.max(blockedUntil, previousDeadline()) - Date.now();
        if (remaining > 0) { show("Debes esperar antes de enviar otro mensaje.", "warning"); return; }
        const data = {
            name: document.getElementById("name").value, email: document.getElementById("email").value,
            phone: document.getElementById("phone").value, company: document.getElementById("company").value,
            subject: document.getElementById("subject").value, message: document.getElementById("message").value,
            privacyAccepted: document.getElementById("privacy").checked, source_page: window.location.pathname,
            hp: document.getElementById("hp").value
        };
        const error = validate(data);
        if (error) { show(error, "danger"); return; }
        const body = JSON.stringify(data);
        if (new TextEncoder().encode(body).length > 16 * 1024) { show("La solicitud es demasiado grande.", "danger"); return; }
        if (!window.QuynzaAPI || typeof window.QuynzaAPI.request !== "function") { show("El formulario no está disponible temporalmente.", "danger"); return; }
        inFlight = true;
        button.disabled = true;
        button.textContent = "Enviando...";
        try {
            const result = await window.QuynzaAPI.request("/contact", {
                method: "POST", headers: { "Content-Type": "application/json" }, body,
                credentials: "omit", includeRetryAfter: true
            });
            if (result && result.ok === true && result.status === 200 && result.data && typeof result.data === "object" && !Array.isArray(result.data) && result.data.success === true) {
                blockedUntil = Date.now() + 30000;
                try { localStorage.setItem("last_contact_time", String(Date.now())); } catch (_) { /* almacenamiento opcional */ }
                form.reset();
                show("Hemos recibido tu mensaje. Nos pondremos en contacto contigo pronto.", "success");
            } else if (result && result.status === 429) {
                const seconds = Number.isInteger(result.retryAfter) && result.retryAfter >= 1 && result.retryAfter <= 900 ? result.retryAfter : null;
                blockedUntil = Date.now() + (seconds || 60) * 1000;
                show(seconds ? `Demasiados intentos. Espera ${seconds} segundos antes de intentarlo de nuevo.` : "Demasiados intentos. Espera antes de intentarlo de nuevo.", "warning");
            } else if (result && result.status === 400) show("Los datos no son válidos. Revisa los campos.", "danger");
            else if (result && result.status === 403) show("El formulario no está disponible desde este origen.", "danger");
            else if (result && (result.status === 405 || result.status === 415)) show("El formulario es incompatible con el servicio disponible.", "danger");
            else if (result && result.status === 413) show("La solicitud es demasiado grande.", "danger");
            else if (result && result.status === 503 && result.data && result.data.code === "SERVICE_UNAVAILABLE") show("El servicio no está disponible temporalmente.", "danger");
            else show(uncertain, "danger");
        } catch (_) { show(uncertain, "danger"); }
        finally { inFlight = false; button.disabled = false; button.textContent = "Enviar Mensaje"; }
    });
    response.textContent = "";
    button.disabled = false;
})();
