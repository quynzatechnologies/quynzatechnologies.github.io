let mensajesOriginales = [];
let mensajesCargados = false, revisionMensajes = 0;
const mensajesPendientes = new Set(), mensajesInciertos = new Set();   // Lista original desde backend

document.addEventListener("DOMContentLoaded", async () => {
    const session = await QuynzaAuthGuard.ready();
    if (!QuynzaAuthGuard.isAuthorized()) return;

cargarMensajes();

    // Filtros dinámicos
    document.getElementById("search-input").addEventListener("input", filtrarMensajes);
    document.getElementById("filter-subject").addEventListener("change", filtrarMensajes);
    document.getElementById("filter-date-from").addEventListener("change", filtrarMensajes);
    document.getElementById("filter-date-to").addEventListener("change", filtrarMensajes);

    // Mostrar nombre de usuario en el dashboard
    const el = document.getElementById("usuario-admin");
    if (!el) return;

    const username = session.user.username;
    if (username) {
        el.textContent = "👤 " + username;
    }
});

// ==========================
// CARGAR MENSAJES
// ==========================
function errorMensajes(r, escritura = false) {
    if (escritura && (r.type === "timeout" || r.type === "network" || r.type === "unexpected")) return "No pudo confirmarse el resultado. Actualice los mensajes antes de volver a operar.";
    if (r.type === "timeout") return "Se agotó el tiempo de espera al consultar mensajes.";
    if (r.type === "network") return "No se pudo conectar con el servicio de mensajes.";
    if (r.type === "http") return "El servicio de mensajes respondió con un error HTTP.";
    return "El servicio devolvió una respuesta de mensajes inválida.";
}
async function cargarMensajes() {
    const revision = ++revisionMensajes;
    const status = document.getElementById("messages-status");
    status.textContent = "Cargando mensajes...";
    const result = await QuynzaAuthGuard.request("/admin/messages/list", { responseType: "array" });
    if (!QuynzaAuthGuard.isAuthorized()) return;
    if (revision !== revisionMensajes) return;
    if (!result.ok || !result.data.every(m => m && typeof m === "object" && !Array.isArray(m) && m.id != null && [m.name, m.email, m.message, m.subject].every(v => v == null || typeof v === "string"))) {
        status.textContent = errorMensajes(result.ok ? {type:"unexpected"} : result) + (mensajesCargados ? " Se muestran los datos anteriores." : "");
        if (!mensajesCargados) document.getElementById("messages-container").replaceChildren();
        return;
    }
    mensajesOriginales = result.data;
    mensajesCargados = true;
    mensajesInciertos.clear();
    status.textContent = "";
    filtrarMensajes();
}

// ==========================
// FILTRADO Y BÚSQUEDA
// ==========================
function inicioDiaLocal(valor, siguiente = false) {
    const partes = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(valor);
    if (!partes) return NaN;
    const [, ano, mes, dia] = partes.map(Number);
    const fecha = new Date(0);
    fecha.setHours(0, 0, 0, 0);
    fecha.setFullYear(ano, mes - 1, dia);
    if (fecha.getFullYear() !== ano || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) return NaN;
    if (siguiente) {
        fecha.setDate(fecha.getDate() + 1);
        fecha.setHours(0, 0, 0, 0);
    }
    return fecha.getTime();
}

function filtrarMensajes() {
    const texto = document.getElementById("search-input").value.toLowerCase();
    const motivo = document.getElementById("filter-subject").value;
    const desde = document.getElementById("filter-date-from").value;
    const hasta = document.getElementById("filter-date-to").value;

    const inicio = desde ? inicioDiaLocal(desde) : null;
    const fin = hasta ? inicioDiaLocal(hasta, true) : null;

    let filtrados = mensajesOriginales.filter(msg => {
        let coincideTexto =
            (msg.name ?? "").toLowerCase().includes(texto) ||
            (msg.email ?? "").toLowerCase().includes(texto) ||
            (msg.message ?? "").toLowerCase().includes(texto);

        let coincideMotivo = motivo ? msg.subject === motivo : true;

        if (!coincideTexto || !coincideMotivo) return false;
        if (!desde && !hasta) return true;
        if ((desde && !Number.isFinite(inicio)) || (hasta && !Number.isFinite(fin)) ||
            (desde && hasta && inicio >= fin) || msg.created_at == null) return false;
        const fecha = new Date(msg.created_at).getTime();
        return Number.isFinite(fecha) && (!desde || fecha >= inicio) && (!hasta || fecha < fin);
    });

    renderizarTabla(filtrados);
}

// ==========================
// RENDERIZAR TABLA
// ==========================
function renderizarTabla(lista) {
    const container = document.getElementById("messages-container");
    // Solo mover el foco si la tabla que lo contiene va a ser reemplazada.
    if (document.activeElement && container.contains(document.activeElement)) {
        document.getElementById("refresh-messages").focus();
    }

    if (lista.length === 0) {
        const mensaje = document.createElement("p");
        mensaje.textContent = "No se encontraron mensajes con los filtros actuales.";
        container.replaceChildren(mensaje);
        return;
    }

    const tabla = document.createElement("table");
    tabla.className = "table table-striped table-bordered";
    const encabezado = document.createElement("thead");
    const filaEncabezado = document.createElement("tr");
    ["Fecha", "Nombre", "Correo", "Motivo", "Mensaje", "Acciones"].forEach(titulo => {
        const celda = document.createElement("th");
        celda.textContent = titulo;
        filaEncabezado.appendChild(celda);
    });
    encabezado.appendChild(filaEncabezado);
    tabla.appendChild(encabezado);

    const cuerpo = document.createElement("tbody");
    lista.forEach(msg => {
        const fila = document.createElement("tr");
        if (!msg.read) fila.classList.add("unread-row");

        [new Date(msg.created_at).toLocaleString(), msg.name, msg.email, msg.subject, msg.message]
            .forEach((valor, indice) => {
                const celda = document.createElement("td");
                celda.textContent = valor ?? "";
                if (indice === 4) celda.classList.add("message-body");
                fila.appendChild(celda);
            });

        const acciones = document.createElement("td");
        if (!msg.read) {
            const botonLeer = document.createElement("button");
            botonLeer.className = "btn btn-success btn-sm";
            botonLeer.textContent = "Marcar leído";
            botonLeer.disabled = mensajesPendientes.has(msg.id) || mensajesInciertos.has(msg.id);
            botonLeer.addEventListener("click", () => marcarLeido(msg.id));
            acciones.appendChild(botonLeer);
            acciones.appendChild(document.createTextNode(" "));
        }
        const botonEliminar = document.createElement("button");
        botonEliminar.className = "btn btn-danger btn-sm";
        botonEliminar.textContent = "Eliminar";
        botonEliminar.disabled = mensajesPendientes.has(msg.id) || mensajesInciertos.has(msg.id);
        botonEliminar.addEventListener("click", () => eliminarMensaje(msg.id));
        acciones.appendChild(botonEliminar);
        fila.appendChild(acciones);
        cuerpo.appendChild(fila);
    });
    tabla.appendChild(cuerpo);
    container.replaceChildren(tabla);
}

// ==========================
// MARCAR COMO LEÍDO
// ==========================
async function operarMensaje(id, accion) {
    if (mensajesPendientes.has(id) || mensajesInciertos.has(id)) return;
    mensajesPendientes.add(id);
    ++revisionMensajes;
    filtrarMensajes();
    const result = await QuynzaAuthGuard.request("/admin/messages/" + accion, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
    });
    if (!QuynzaAuthGuard.isAuthorized()) return;
    ++revisionMensajes;
    mensajesPendientes.delete(id);
    if (!result.ok || result.data.success !== true) {
        const fallo = result.ok ? {type:"unexpected"} : result;
        if (["timeout", "network", "unexpected"].includes(fallo.type)) mensajesInciertos.add(id);
        document.getElementById("messages-status").textContent = errorMensajes(fallo, true);
        filtrarMensajes();
        return;
    }
    if (accion === "delete") mensajesOriginales = mensajesOriginales.filter(m => m.id !== id);
    else { const mensaje = mensajesOriginales.find(m => m.id === id); if (mensaje) mensaje.read = true; }
    filtrarMensajes();
    await cargarMensajes();
}
async function marcarLeido(id) { return operarMensaje(id, "mark-read"); }
async function eliminarMensaje(id) {
    if (mensajesPendientes.has(id) || mensajesInciertos.has(id)) return;
    if (!confirm("¿Seguro que quieres eliminar este mensaje?")) return;
    return operarMensaje(id, "delete");
}
