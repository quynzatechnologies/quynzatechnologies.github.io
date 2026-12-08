(function (window, document) {
    "use strict";
    let pending = false;
    window.cerrarSesion = async function () {
        if (pending) return;
        pending = true;
        window.QuynzaSession.block("student");
        window.QuynzaAuthGuard.block("Cerrando la sesión académica…");
        let confirmed = false;
        try {
            const result = await window.QuynzaSession.logout("student");
            confirmed = result.ok && result.remoteRevoked === true;
        } catch (_) { /* Se conserva el bloqueo si no se confirma la revocación. */ }
        const login = document.documentElement.dataset.authLogin;
        window.location.replace(login + (login.includes("?") ? "&" : "?") + "logout=" + (confirmed ? "confirmed" : "uncertain"));
    };
})(window, document);
