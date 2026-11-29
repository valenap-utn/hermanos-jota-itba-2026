export function formatearMoneda(valor) {
    const numero = Number(valor) || 0;
    return `$${numero.toLocaleString("es-AR")}`;
}

export function formatearFecha(fechaIso) {
    if (!fechaIso) return null;
    const fecha = new Date(fechaIso);
    if (Number.isNaN(fecha.getTime())) return null;

    return fecha.toLocaleString("es-AR", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

export function formatearEstado(estado) {
    if (!estado || typeof estado !== "string") return "Confirmado";
    const normalizado = estado.trim().toLowerCase();
    if (!normalizado) return "Confirmado";
    return normalizado.charAt(0).toUpperCase() + normalizado.slice(1);
}

const ESTADOS_VALIDOS = new Set([
    "pendiente",
    "confirmado",
    "enviado",
    "entregado",
    "cancelado"
]);

export function obtenerClaseEstado(estado) {
    const normalizado = typeof estado === "string"
        ? estado.trim().toLowerCase()
        : "";
    return ESTADOS_VALIDOS.has(normalizado)
        ? `pedido-estado--${normalizado}`
        : "pedido-estado--confirmado";
}

export function contarUnidadesPedido(items) {
    if (!Array.isArray(items)) return 0;
    return items.reduce((acumulado, item) => acumulado + (Number(item?.cantidad) || 0), 0);
}
