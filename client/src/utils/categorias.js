export function formatearNombreCategoria(nombre) {
    if (typeof nombre !== "string") return "";
    const limpio = nombre.trim();
    if (!limpio) return "";
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

export function compararCategoriasEs(a, b) {
    return String(a || "").localeCompare(String(b || ""), "es", {
        sensitivity: "base",
    });
}
