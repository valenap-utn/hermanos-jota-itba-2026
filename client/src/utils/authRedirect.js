const RUTAS_AUTENTICACION = new Set(["/login", "/registro"]);

export function resolverRutaRetorno(from) {
    if (!from) return "/";

    const destino =
        typeof from === "string"
            ? from
            : typeof from === "object" && typeof from.pathname === "string"
                ? `${from.pathname}${from.search || ""}${from.hash || ""}`
                : null;

    if (!destino) return "/";

    if (!destino.startsWith("/") || destino.startsWith("//")) {
        return "/";
    }

    const pathname = destino.split(/[?#]/)[0];

    if (RUTAS_AUTENTICACION.has(pathname)) {
        return "/";
    }

    return destino;
}
