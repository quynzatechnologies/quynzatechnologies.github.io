document.addEventListener("DOMContentLoaded", async () => {
    const session = await QuynzaAuthGuard.ready();
    if (!QuynzaAuthGuard.isAuthorized()) return;
    for (const id of ["admin-name", "usuario-admin"]) {
        const el = document.getElementById(id);
        if (el) el.textContent = session.user.username;
    }
});
