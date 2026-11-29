import { apiFetch } from "./apiClient";

// Envía el pedido del usuario autenticado mediante POST /api/pedidos
// El encabezado Authorization Bearer lo inyecta automáticamente apiFetch
export async function crearPedido(items = []) {
    const itemsNormalizados = Array.isArray(items)
        ? items.map((item) => ({
            producto: item?.producto ?? item?.id ?? item?._id,
            cantidad: item?.cantidad
        }))
        : [];

    const respuesta = await apiFetch("/pedidos", {
        method: "POST",
        body: { items: itemsNormalizados }
    });

    return respuesta.data;
}

// Obtiene el historial de pedidos del usuario autenticado mediante GET /api/pedidos
export async function obtenerMisPedidos(params = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", params.page);
    if (params.limit) query.set("limit", params.limit);

    const queryString = query.toString();
    const path = queryString ? `/pedidos?${queryString}` : "/pedidos";
    const respuesta = await apiFetch(path);

    return {
        pedidos: Array.isArray(respuesta.data) ? respuesta.data : [],
        meta: respuesta.meta || null
    };
}

// Obtiene todos los pedidos del sistema (solo ADMIN) mediante GET /api/pedidos/admin
export async function obtenerTodosLosPedidos(params = {}) {
    const query = new URLSearchParams();
    if (params.estado && params.estado !== "todos") query.set("estado", params.estado);
    if (params.busqueda) query.set("busqueda", params.busqueda);
    if (params.page) query.set("page", params.page);
    if (params.limit) query.set("limit", params.limit);

    const queryString = query.toString();
    const path = queryString ? `/pedidos/admin?${queryString}` : "/pedidos/admin";
    const respuesta = await apiFetch(path);

    return {
        pedidos: Array.isArray(respuesta.data) ? respuesta.data : [],
        meta: respuesta.meta || null
    };
}

// Obtiene el detalle de un pedido por id mediante GET /api/pedidos/:id
export async function obtenerPedidoPorId(id) {
    const respuesta = await apiFetch(`/pedidos/${id}`);
    return respuesta.data;
}
