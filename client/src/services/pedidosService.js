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
export async function obtenerMisPedidos() {
    const respuesta = await apiFetch("/pedidos");
    return Array.isArray(respuesta.data) ? respuesta.data : [];
}

// Obtiene todos los pedidos del sistema (solo ADMIN) mediante GET /api/pedidos/admin
export async function obtenerTodosLosPedidos() {
    const respuesta = await apiFetch("/pedidos/admin");
    return Array.isArray(respuesta.data) ? respuesta.data : [];
}

// Obtiene el detalle de un pedido por id mediante GET /api/pedidos/:id
export async function obtenerPedidoPorId(id) {
    const respuesta = await apiFetch(`/pedidos/${id}`);
    return respuesta.data;
}
