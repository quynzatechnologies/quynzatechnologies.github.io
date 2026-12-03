let mensajesOriginales = [];   // Lista original desde backend

document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem("logueado-admin") !== "true") {
        window.location.href = "/admin/login_admin.html";
        return;
    }

    cargarMensajes();

    // Filtros dinámicos
    document.getElementById("search-input").addEventListener("input", filtrarMensajes);
    document.getElementById("filter-subject").addEventListener("change", filtrarMensajes);
    document.getElementById("filter-date-from").addEventListener("change", filtrarMensajes);
    document.getElementById("filter-date-to").addEventListener("change", filtrarMensajes);

    // Mostrar nombre de usuario en el dashboard
    const el = document.getElementById("usuario-admin");
    if (!el) return;

    const username = localStorage.getItem("admin-username");
    if (username) {
        el.textContent = "👤 " + username;
    }
});

// ==========================
// CARGAR MENSAJES
// ==========================
async function cargarMensajes() {
    const container = document.getElementById("messages-container");
    container.textContent = "Cargando mensajes...";

    try {
        const res = await fetch("https://backend-quynza-pages.vercel.app/api/admin/messages/list");
        const data = await res.json();

        mensajesOriginales = data;
        renderizarTabla(mensajesOriginales);

    } catch (err) {
        console.error(err);
        container.textContent = "Error al cargar mensajes.";
    }
}

// ==========================
// FILTRADO Y BÚSQUEDA
// ==========================
function filtrarMensajes() {
    const texto = document.getElementById("search-input").value.toLowerCase();
    const motivo = document.getElementById("filter-subject").value;
    const desde = document.getElementById("filter-date-from").value;
    const hasta = document.getElementById("filter-date-to").value;

    let filtrados = mensajesOriginales.filter(msg => {
        let coincideTexto =
            (msg.name ?? "").toLowerCase().includes(texto) ||
            (msg.email ?? "").toLowerCase().includes(texto) ||
            (msg.message ?? "").toLowerCase().includes(texto);

        let coincideMotivo = motivo ? msg.subject === motivo : true;

        let fecha = new Date(msg.created_at);

        let coincideFechaDesde = desde ? fecha >= new Date(desde) : true;

        let coincideFechaHasta = hasta ? fecha <= new Date(hasta) : true;

        return coincideTexto && coincideMotivo && coincideFechaDesde && coincideFechaHasta;
    });

    renderizarTabla(filtrados);
}

// ==========================
// RENDERIZAR TABLA
// ==========================
function renderizarTabla(lista) {
    const container = document.getElementById("messages-container");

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
            botonLeer.addEventListener("click", () => marcarLeido(msg.id));
            acciones.appendChild(botonLeer);
            acciones.appendChild(document.createTextNode(" "));
        }
        const botonEliminar = document.createElement("button");
        botonEliminar.className = "btn btn-danger btn-sm";
        botonEliminar.textContent = "Eliminar";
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
async function marcarLeido(id) {
    await fetch("https://backend-quynza-pages.vercel.app/api/admin/messages/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
    });

    cargarMensajes();
}

// ==========================
// ELIMINAR MENSAJE
// ==========================
async function eliminarMensaje(id) {
    if (!confirm("¿Seguro que quieres eliminar este mensaje?")) return;

    await fetch("https://backend-quynza-pages.vercel.app/api/admin/messages/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
    });

    cargarMensajes();
}
