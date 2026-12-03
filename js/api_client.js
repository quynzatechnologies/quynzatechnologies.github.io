(function (window) {
    "use strict";
    const BASE_URL = "https://backend-quynza-pages.vercel.app/api";
    const DEFAULT_TIMEOUT = 12000;

    // Devuelve {ok, status, data} o {ok: false, type, status, data?}.
    // type: http, network, timeout o unexpected; status es null sin respuesta.
    async function request(path, options = {}) {
        const controller = new AbortController();
        const timeout = options.timeout === undefined ? DEFAULT_TIMEOUT : options.timeout;
        let status = null, timedOut = false, timer;
        const deadline = new Promise((_, reject) => {
            timer = setTimeout(() => {
                timedOut = true;
                controller.abort();
                reject(new Error("timeout"));
            }, timeout);
        });
        try {
            const operation = (async () => {
                const response = await fetch(BASE_URL + path, {
                    method: options.method || "GET", headers: options.headers,
                    body: options.body, signal: controller.signal
                });
                status = response.status;
                const text = await response.text();
                let data;
                try { data = JSON.parse(text); }
                catch { return { ok: false, type: "unexpected", status }; }
                if (!data || typeof data !== "object" || (response.ok && (options.responseType === "array" ? !Array.isArray(data) : Array.isArray(data))) || (!response.ok && Array.isArray(data)))
                    return { ok: false, type: "unexpected", status };
                if (!response.ok) return { ok: false, type: "http", status, data };
                return { ok: true, status, data };
            })();
            return await Promise.race([operation, deadline]);
        } catch (_) {
            return { ok: false, type: timedOut ? "timeout" : "network", status };
        } finally {
            clearTimeout(timer);
        }
    }

    // Solo se muestran mensajes conocidos, nunca texto arbitrario del servidor.
    function errorMessage(result, registration) {
        if (result.type === "timeout") return registration
            ? "Se agotó el tiempo de espera. No pudo confirmarse el resultado del registro."
            : "Se agotó el tiempo de espera. Inténtelo nuevamente.";
        if (result.type === "network") return registration
            ? "No se pudo conectar con el servicio. No pudo confirmarse el resultado del registro."
            : "No se pudo conectar con el servicio. Compruebe su conexión e inténtelo nuevamente.";
        if (result.status >= 500) return "El servicio no está disponible temporalmente. Inténtelo más tarde.";
        if (result.type === "unexpected") return "El servicio devolvió una respuesta inesperada. Inténtelo más tarde.";
        const error = result.data && result.data.error;
        if (result.type === "http") {
            if (result.status === 400 && error === "Faltan credenciales") return "Faltan credenciales";
            if (result.status === 400 && error === "Faltan datos") return "Faltan datos";
            if (result.status === 400 && error === "Código inválido o ya usado") return "No se pudo validar el código. Compruebe el código o inténtelo más tarde.";
            if (result.status === 401 && error === "Contraseña incorrecta") return "Contraseña incorrecta";
            if (result.status === 404 && error === "Usuario no encontrado") return "Usuario no encontrado";
            if (result.status === 401 && error === "Usuario o contraseña inválidos") return "No se pudo iniciar sesión. Compruebe sus datos o inténtelo más tarde.";
            if (result.status === 400 && error === "Error al registrar usuario") return "Error al registrar usuario";
        }
        return "No se pudo completar la operación. Inténtelo más tarde.";
    }
    window.QuynzaAPI = { request, errorMessage };
})(window);
