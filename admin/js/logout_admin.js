let logoutAdminPending = false;
async function cerrarSesionAdmin() {
    if (logoutAdminPending) return;
    logoutAdminPending = true;
    QuynzaSession.block("admin");
    QuynzaAuthGuard.block("Cerrando sesión…");
    let result;
    try { result = await QuynzaSession.logout("admin"); }
    catch (_) { result = { ok: false }; }
    const notice = result.ok && result.remoteRevoked !== false ? "confirmed" : "uncertain";
    window.location.replace("/admin/login_admin.html?logout=" + notice);
}
