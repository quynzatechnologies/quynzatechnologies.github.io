let mensajesOriginales = [];
let mensajesCargados = false, revisionMensajes = 0, mensajeSeleccionado = null;
let consultaPendiente = false, operacionPendiente = false, contextoMensajes = null;
const mensajesPendientes = new Set(), mensajesInciertos = new Set();
const nodoMensaje = id => document.getElementById(id);

function contextoVigente(contexto) {
    return QuynzaAuthGuard.isAuthorized() && (!QuynzaAuthGuard.identity || QuynzaAuthGuard.identity() === contexto);
}
function vigilarCaducidad(contexto) {
    const vencimiento = Date.parse(contexto && contexto.expiresAt);
    if (!Number.isFinite(vencimiento) || typeof setTimeout !== "function") return;
    const esperar = () => {
        const restante = vencimiento - Date.now();
        if (restante <= 0) { if (!contextoVigente(contexto)) limpiarMensajes(); return; }
        setTimeout(esperar, Math.min(restante, 2147483647));
    };
    esperar();
}
function limpiarMensajes() {
    ++revisionMensajes;
    mensajesOriginales = []; mensajesCargados = false; mensajeSeleccionado = null;
    mensajesPendientes.clear(); mensajesInciertos.clear();
    for (const id of ["messages-total", "messages-unread", "messages-read"]) nodoMensaje(id).textContent = "—";
    nodoMensaje("messages-container").replaceChildren();
    nodoMensaje("message-detail-content").replaceChildren();
    nodoMensaje("messages-results").textContent = "";
    nodoMensaje("messages-workspace").classList.remove("detail-open");
}

document.addEventListener("DOMContentLoaded", async () => {
    const session = await QuynzaAuthGuard.ready();
    if (!QuynzaAuthGuard.isAuthorized()) return;
    contextoMensajes = QuynzaAuthGuard.identity ? QuynzaAuthGuard.identity() : session;
    vigilarCaducidad(contextoMensajes);
    for (const id of ["search-input", "filter-subject", "filter-read", "filter-date-from", "filter-date-to"])
        nodoMensaje(id).addEventListener(id === "search-input" ? "input" : "change", filtrarMensajes);
    nodoMensaje("message-back").addEventListener("click", () => {
        nodoMensaje("messages-workspace").classList.remove("detail-open");
        nodoMensaje("messages-list-title").focus();
    });
    const logout = nodoMensaje("cerrar-sesion");
    if (logout) logout.addEventListener("click", limpiarMensajes);
    const user = nodoMensaje("usuario-admin");
    if (user && session.user.username) user.textContent = "👤 " + session.user.username;
    cargarMensajes();
});
if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("pagehide", limpiarMensajes);
    window.addEventListener("storage", event => {
        if ((event.key === "quynza-logout-blocked-admin" || event.key === "quynza-session-generation-admin") && event.oldValue !== event.newValue) limpiarMensajes();
    });
}

function errorMensajes(r, escritura = false) {
    if (escritura && ["timeout", "network", "unexpected"].includes(r.type)) return "No pudo confirmarse el resultado. Actualice los mensajes antes de volver a operar.";
    if (r.type === "timeout") return "Se agotó el tiempo de espera al consultar mensajes.";
    if (r.type === "network") return "No se pudo conectar con el servicio de mensajes.";
    if (r.type === "http") return "El servicio de mensajes respondió con un error HTTP.";
    return "El servicio devolvió una respuesta de mensajes inválida.";
}
function actualizarControles() {
    nodoMensaje("refresh-messages").disabled = consultaPendiente || operacionPendiente;
}
async function cargarMensajes() {
    if (consultaPendiente || operacionPendiente || !QuynzaAuthGuard.isAuthorized()) return;
    const contexto = QuynzaAuthGuard.identity ? QuynzaAuthGuard.identity() : contextoMensajes;
    const revision = ++revisionMensajes;
    if (document.activeElement === nodoMensaje("refresh-messages") || nodoMensaje("message-detail-content").contains(document.activeElement)) {
        nodoMensaje(nodoMensaje("messages-workspace").classList.contains("detail-open") ? "message-detail-title" : "messages-list-title").focus();
    }
    consultaPendiente = true; actualizarControles();
    if (mensajesCargados) renderizarDetalle();
    nodoMensaje("messages-status").textContent = "Cargando mensajes…";
    let result;
    try { result = await QuynzaAuthGuard.request("/admin/messages/list", { responseType: "array" }); }
    catch (_) { result = { ok: false, type: "network" }; }
    consultaPendiente = false; actualizarControles();
    if (!contextoVigente(contexto)) { limpiarMensajes(); return; }
    if (revision !== revisionMensajes) return;
    if (!result.ok || !Array.isArray(result.data) || !result.data.every(m => m && typeof m === "object" && !Array.isArray(m) && m.id != null && [m.name, m.email, m.message, m.subject].every(v => v == null || typeof v === "string"))) {
        if (nodoMensaje("message-detail").contains(document.activeElement)) nodoMensaje("refresh-messages").focus();
        limpiarMensajes();
        nodoMensaje("messages-status").textContent = errorMensajes(result.ok ? { type: "unexpected" } : result);
        return;
    }
    mensajesOriginales = result.data.slice().sort((a, b) => {
        const x = a.created_at == null ? NaN : Date.parse(a.created_at), y = b.created_at == null ? NaN : Date.parse(b.created_at);
        return (Number.isFinite(y) ? y : -Infinity) - (Number.isFinite(x) ? x : -Infinity) || 0;
    });
    mensajesCargados = true; mensajesInciertos.clear();
    if (!mensajesOriginales.some(m => m.id === mensajeSeleccionado)) {
        if (mensajeSeleccionado !== null && nodoMensaje("message-detail").contains(document.activeElement)) nodoMensaje("messages-list-title").focus();
        mensajeSeleccionado = null;
    }
    nodoMensaje("messages-status").textContent = "";
    actualizarResumen(); filtrarMensajes();
}
function actualizarResumen() {
    const leidos = mensajesOriginales.filter(m => !!m.read).length;
    nodoMensaje("messages-total").textContent = String(mensajesOriginales.length);
    nodoMensaje("messages-unread").textContent = String(mensajesOriginales.length - leidos);
    nodoMensaje("messages-read").textContent = String(leidos);
}
function inicioDiaLocal(valor, siguiente = false) {
    const partes = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(valor);
    if (!partes) return NaN;
    const [, ano, mes, dia] = partes.map(Number);
    const fecha = new Date(0); fecha.setHours(0, 0, 0, 0); fecha.setFullYear(ano, mes - 1, dia);
    if (fecha.getFullYear() !== ano || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) return NaN;
    if (siguiente) { fecha.setDate(fecha.getDate() + 1); fecha.setHours(0, 0, 0, 0); }
    return fecha.getTime();
}
function filtrarMensajes() {
    if (!mensajesCargados) return;
    const texto = nodoMensaje("search-input").value.toLowerCase().trim(), motivo = nodoMensaje("filter-subject").value;
    const lectura = nodoMensaje("filter-read").value, desde = nodoMensaje("filter-date-from").value, hasta = nodoMensaje("filter-date-to").value;
    const inicio = desde ? inicioDiaLocal(desde) : null, fin = hasta ? inicioDiaLocal(hasta, true) : null;
    const filtrados = mensajesOriginales.filter(msg => {
        if (![msg.name, msg.email, msg.subject, msg.message].some(v => (v ?? "").toLowerCase().includes(texto))) return false;
        if (motivo && msg.subject !== motivo) return false;
        if (lectura === "read" && !msg.read || lectura === "unread" && msg.read) return false;
        if (!desde && !hasta) return true;
        if ((desde && !Number.isFinite(inicio)) || (hasta && !Number.isFinite(fin)) || (desde && hasta && inicio >= fin) || msg.created_at == null) return false;
        const fecha = new Date(msg.created_at).getTime();
        return Number.isFinite(fecha) && (!desde || fecha >= inicio) && (!hasta || fecha < fin);
    });
    nodoMensaje("messages-results").textContent = `${filtrados.length} de ${mensajesOriginales.length} mensajes de la consulta`;
    renderizarTabla(filtrados); renderizarDetalle();
}
function textoElemento(tag, clase, valor) {
    const elemento = document.createElement(tag); elemento.className = clase; elemento.textContent = valor; return elemento;
}
function fechaMensaje(valor) {
    const fecha = valor == null ? NaN : Date.parse(valor);
    return Number.isFinite(fecha) ? new Date(fecha).toLocaleString() : "Fecha no disponible";
}
function renderizarTabla(lista) {
    const container = nodoMensaje("messages-container");
    if (document.activeElement && container.contains(document.activeElement)) nodoMensaje("refresh-messages").focus();
    if (!lista.length) {
        container.replaceChildren(textoElemento("p", "messages-empty", mensajesOriginales.length ? "No hay mensajes que coincidan con los filtros." : "No hay mensajes disponibles en esta consulta.")); return;
    }
    const list = document.createElement("ul"); list.className = "messages-list";
    lista.forEach(msg => {
        const item = document.createElement("li"), button = document.createElement("button");
        button.type = "button"; button.className = "message-item" + (!msg.read ? " message-item--unread" : "");
        button.setAttribute("aria-pressed", String(msg.id === mensajeSeleccionado));
        const top = document.createElement("span"); top.className = "message-item__top";
        top.appendChild(textoElemento("strong", "message-item__sender", msg.name || msg.email || "Remitente no disponible"));
        top.appendChild(textoElemento("span", "message-item__date", fechaMensaje(msg.created_at)));
        button.appendChild(top);
        button.appendChild(textoElemento("span", "message-item__subject", msg.subject || "Sin motivo"));
        button.appendChild(textoElemento("span", "message-item__preview", (msg.message || "Sin contenido").replace(/\s+/g, " ").slice(0, 140)));
        button.appendChild(textoElemento("span", "message-item__state", msg.read ? "Leído" : "Sin leer"));
        button.addEventListener("click", () => { mensajeSeleccionado = msg.id; nodoMensaje("messages-workspace").classList.add("detail-open"); renderizarTabla(lista); renderizarDetalle(); nodoMensaje("message-detail-title").focus(); });
        item.appendChild(button); list.appendChild(item);
    });
    container.replaceChildren(list);
}
function renderizarDetalle() {
    const content = nodoMensaje("message-detail-content"), msg = mensajesOriginales.find(m => m.id === mensajeSeleccionado);
    if (!msg) {
        nodoMensaje("messages-workspace").classList.remove("detail-open");
        content.replaceChildren(textoElemento("p", "messages-empty", "Selecciona un mensaje para leerlo.")); return;
    }
    const details = document.createElement("dl"); details.className = "message-meta";
    [["Remitente", msg.name || "No disponible"], ["Correo", msg.email || "No disponible"], ["Motivo", msg.subject || "No disponible"], ["Recibido", fechaMensaje(msg.created_at)], ["Estado", msg.read ? "Leído" : "Sin leer"]].forEach(([nombre, valor]) => {
        details.appendChild(textoElemento("dt", "", nombre)); details.appendChild(textoElemento("dd", "", valor));
    });
    const body = textoElemento("p", "message-detail__body", msg.message || "Sin contenido");
    const actions = document.createElement("div"); actions.className = "message-actions";
    if (!msg.read) {
        const read = textoElemento("button", "admin-button admin-button--primary", "Marcar como leído"); read.type = "button";
        read.disabled = consultaPendiente || operacionPendiente || mensajesInciertos.has(msg.id); read.addEventListener("click", () => marcarLeido(msg.id)); actions.appendChild(read);
    }
    const del = textoElemento("button", "admin-button message-delete", "Eliminar mensaje"); del.type = "button";
    del.disabled = consultaPendiente || operacionPendiente || mensajesInciertos.has(msg.id); del.addEventListener("click", () => eliminarMensaje(msg.id)); actions.appendChild(del);
    content.replaceChildren(details, textoElemento("h3", "", "Mensaje"), body, actions);
}
async function operarMensaje(id, accion) {
    if (consultaPendiente || operacionPendiente || mensajesPendientes.has(id) || mensajesInciertos.has(id) || !QuynzaAuthGuard.isAuthorized()) return;
    const contexto = QuynzaAuthGuard.identity ? QuynzaAuthGuard.identity() : contextoMensajes, revision = ++revisionMensajes;
    if (nodoMensaje("message-detail-content").contains(document.activeElement)) nodoMensaje("message-detail-title").focus();
    operacionPendiente = true; mensajesPendientes.add(id); actualizarControles(); renderizarDetalle();
    let result;
    try { result = await QuynzaAuthGuard.request("/admin/messages/" + accion, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); }
    catch (_) { result = { ok: false, type: "network" }; }
    operacionPendiente = false; mensajesPendientes.delete(id); actualizarControles();
    if (!contextoVigente(contexto)) { limpiarMensajes(); return; }
    if (revision !== revisionMensajes) return;
    if (!result.ok || !result.data || result.data.success !== true) {
        const fallo = result.ok ? { type: "unexpected" } : result;
        if (["timeout", "network", "unexpected"].includes(fallo.type)) mensajesInciertos.add(id);
        nodoMensaje("messages-status").textContent = errorMensajes(fallo, true); renderizarDetalle(); return;
    }
    if (accion === "delete") { mensajesOriginales = mensajesOriginales.filter(m => m.id !== id); if (mensajeSeleccionado === id) { mensajeSeleccionado = null; nodoMensaje("messages-list-title").focus(); } }
    else { const msg = mensajesOriginales.find(m => m.id === id); if (msg) msg.read = true; }
    actualizarResumen(); filtrarMensajes();
    await cargarMensajes();
}
async function marcarLeido(id) { return operarMensaje(id, "mark-read"); }
async function eliminarMensaje(id) {
    if (consultaPendiente || operacionPendiente || mensajesPendientes.has(id) || mensajesInciertos.has(id)) return;
    const contexto = QuynzaAuthGuard.identity ? QuynzaAuthGuard.identity() : contextoMensajes;
    if (!await window.adminConfirm("Esta acción eliminará el mensaje.", "Eliminar mensaje", "Eliminar")) return;
    if (!contextoVigente(contexto) || !mensajesOriginales.some(m => m.id === id)) return;
    return operarMensaje(id, "delete");
}
