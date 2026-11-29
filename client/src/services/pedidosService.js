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
