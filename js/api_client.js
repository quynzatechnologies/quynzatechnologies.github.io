(function (window) {
    "use strict";
    const BASE_URL = "https://api.quynza.co/api";
    const DEFAULT_TIMEOUT = 12000;

    // Devuelve {ok, status, data} o {ok: false, type, status, data?}.
    // type: http, network, timeout o unexpected; status es null sin respuesta.
    async function request(path, options = {}) {
        const controller = new AbortController();
        const timeout = options.timeout === undefined ? DEFAULT_TIMEOUT : options.timeout;
        let status = null, timedOut = false, timer, retryAfter;
        const withRetryAfter = result => {
            if (options.includeRetryAfter === true && result.status === 429 && retryAfter !== undefined) result.retryAfter = retryAfter;
            return result;
        };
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
                    body: options.body, signal: controller.signal, credentials: options.credentials || "same-origin"
                });
                status = response.status;
                if (options.includeRetryAfter === true && status === 429 && response.headers) {
                    const value = response.headers.get("retry-after");
                    if (options.retryAfterMode === "activation" && typeof value === "string") {
                        if (/^\d+$/.test(value)) {
                            const seconds = Number(value);
                            // Un intervalo enorme se conserva como espera máxima representable.
                            retryAfter = Number.isSafeInteger(seconds) ? seconds : Math.floor(Number.MAX_SAFE_INTEGER / 1000);
                        } else if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value)) {
                            const date = Date.parse(value);
                            if (Number.isFinite(date)) retryAfter = Math.max(0, Math.ceil((date - Date.now()) / 1000));
                        }
                    } else if (typeof value === "string" && /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 900)
                        retryAfter = Number(value);
                }
                const limit = 2 * 1024 * 1024;
                const length = response.headers && response.headers.get("content-length");
                if (length && Number(length) > limit) { controller.abort(); return { ok: false, type: "unexpected", status }; }
                let text;
                if (response.body && response.body.getReader) {
                    const reader = response.body.getReader(), decoder = new TextDecoder();
                    let size = 0, parts = [];
                    while (true) {
                        const chunk = await reader.read();
                        if (chunk.done) break;
                        size += chunk.value.byteLength;
                        if (size > limit) { controller.abort(); return { ok: false, type: "unexpected", status }; }
                        parts.push(decoder.decode(chunk.value, { stream: true }));
                    }
                    parts.push(decoder.decode()); text = parts.join("");
                } else {
                    text = await response.text();
                    if (text.length > limit) return { ok: false, type: "unexpected", status };
                }
                let data;
                try { data = JSON.parse(text); }
                catch { return { ok: false, type: "unexpected", status }; }
                if (!data || typeof data !== "object" || (response.ok && (options.responseType === "array" ? !Array.isArray(data) : Array.isArray(data))) || (!response.ok && Array.isArray(data)))
                    return { ok: false, type: "unexpected", status };
                if (!response.ok) return { ok: false, type: "http", status, data };
                return { ok: true, status, data };
            })();
            return withRetryAfter(await Promise.race([operation, deadline]));
        } catch (_) {
            return withRetryAfter({ ok: false, type: timedOut ? "timeout" : "network", status });
        } finally {
            clearTimeout(timer);
        }
    }

    // Solo se muestran mensajes conocidos, nunca texto arbitrario del servidor.
    function errorMessage(result, registration) {
        if (registration) {
            if (result.type === "timeout" || result.type === "network" || result.type === "unexpected" || result.status >= 500)
                return "No se confirmó el registro. La cuenta podría haberse creado; intenta iniciar sesión antes de repetir el registro.";
            if (result.status === 429) return "Demasiados intentos. Inténtalo más tarde.";
            if (result.status === 409) return "No se pudo registrar ese nombre de usuario. Prueba con otro.";
            if (result.status === 400 && result.data?.error === "Código inválido o incompatible") return "El código es inválido, ya fue utilizado o no corresponde a este curso.";
            if (result.status === 400) return "Los datos de registro no son válidos. Revisa los campos.";
            return "No se pudo completar el registro. Revisa los datos e inténtalo más tarde.";
        }
        if (result.type === "busy") return "Hay otra operación de sesión en curso. Inténtelo nuevamente.";
        if (result.type === "locks-unavailable") return "Este navegador no permite coordinar la sesión.";
        if (result.type === "storage") return "No se puede acceder al almacenamiento necesario para la sesión.";
        if (result.type === "blocked" || result.type === "superseded") return "La sesión cambió o ya no está disponible. Inicie sesión nuevamente.";
        if (result.confirmationFailed) return "No se pudo confirmar la sesión. Inténtelo más tarde.";
        if (result.type === "timeout") return registration
            ? "Se agotó el tiempo de espera. No pudo confirmarse el resultado del registro."
            : "Se agotó el tiempo de espera. Inténtelo nuevamente.";
        if (result.type === "network") return registration
            ? "No se pudo conectar con el servicio. No pudo confirmarse el resultado del registro."
            : "No se pudo conectar con el servicio. Compruebe su conexión e inténtelo nuevamente.";
        if (result.type === "http" && result.status === 401) return "No se pudo iniciar sesión. Compruebe sus datos o inténtelo más tarde.";
        if (result.status === 403) return "Acceso denegado.";
        if (result.type === "http" && result.status === 429) return "Demasiados intentos. Inténtelo más tarde.";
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
