import { apiFetch } from "./apiClient";
import {
    crearPedido,
    obtenerMisPedidos,
    obtenerPedidoPorId,
    obtenerTodosLosPedidos
} from "./pedidosService";

jest.mock("./apiClient", () => ({
    apiFetch: jest.fn()
}));

const pedidoCreado = {
    _id: "6601a2b3c4d5e6f708192a3b",
    usuario: "507f1f77bcf86cd799439011",
    items: [
        {
            producto: "507f1f77bcf86cd799439012",
            nombre: "Silla Córdoba",
            precio: 120000,
            cantidad: 2,
            subtotal: 240000
        }
    ],
    total: 240000,
    estado: "confirmado",
    createdAt: "2026-11-28T22:00:00.000Z"
};

describe("pedidosService", () => {
    beforeEach(() => {
        jest.resetAllMocks();
    });

    describe("crearPedido", () => {
        test("normaliza los ítems del carrito, llama a POST /pedidos y retorna el pedido creado", async () => {
            apiFetch.mockResolvedValue({
                status: "success",
                data: pedidoCreado
            });

            const itemsCarrito = [
                {
                    id: "507f1f77bcf86cd799439012",
                    nombre: "Silla Córdoba",
                    precio: 120000,
                    stock: 5,
                    cantidad: 2
                },
                {
                    producto: "507f1f77bcf86cd799439013",
                    cantidad: 1
                }
            ];

            const resultado = await crearPedido(itemsCarrito);

            expect(apiFetch).toHaveBeenCalledTimes(1);
            expect(apiFetch).toHaveBeenCalledWith("/pedidos", {
                method: "POST",
                body: {
                    items: [
                        { producto: "507f1f77bcf86cd799439012", cantidad: 2 },
                        { producto: "507f1f77bcf86cd799439013", cantidad: 1 }
                    ]
                }
            });
            expect(resultado).toEqual(pedidoCreado);
        });

        test.each([
            ["stock insuficiente (400)", Object.assign(new Error('Stock insuficiente para "Silla Córdoba".'), { status: 400 })],
            ["sesión expirada (401)", Object.assign(new Error("Token inválido o vencido"), { status: 401, sesionExpirada: true })],
            ["conflicto de stock (409)", Object.assign(new Error('No fue posible reservar stock para "Silla Córdoba".'), { status: 409 })]
        ])("propaga el error ante %s conservando su status", async (_, error) => {
            apiFetch.mockRejectedValue(error);

            await expect(
                crearPedido([{ id: "507f1f77bcf86cd799439012", cantidad: 2 }])
            ).rejects.toBe(error);
        });
    });

    describe("obtenerMisPedidos", () => {
        test("llama a GET /pedidos con query params de paginación y retorna pedidos y meta", async () => {
            const meta = { total: 8, page: 2, limit: 6, totalPages: 2 };
            apiFetch.mockResolvedValue({
                status: "success",
                data: [pedidoCreado],
                meta
            });

            const resultado = await obtenerMisPedidos({ page: 2, limit: 6 });

            expect(apiFetch).toHaveBeenCalledWith("/pedidos?page=2&limit=6");
            expect(resultado).toEqual({
                pedidos: [pedidoCreado],
                meta
            });
        });

        test("funciona sin parámetros devolviendo meta null", async () => {
            apiFetch.mockResolvedValue({
                status: "success",
                data: [pedidoCreado]
            });

            const resultado = await obtenerMisPedidos();

            expect(apiFetch).toHaveBeenCalledWith("/pedidos");
            expect(resultado).toEqual({
                pedidos: [pedidoCreado],
                meta: null
            });
        });
    });

    describe("obtenerTodosLosPedidos", () => {
        test("envía filtros y paginación a GET /pedidos/admin y retorna pedidos y meta", async () => {
            const meta = { total: 4, page: 1, limit: 6, totalPages: 1, montoTotal: 960000 };
            apiFetch.mockResolvedValue({
                status: "success",
                data: [pedidoCreado],
                meta
            });

            const resultado = await obtenerTodosLosPedidos({
                estado: "confirmado",
                busqueda: "maria",
                page: 1,
                limit: 6
            });

            expect(apiFetch).toHaveBeenCalledWith(
                "/pedidos/admin?estado=confirmado&busqueda=maria&page=1&limit=6"
            );
            expect(resultado).toEqual({
                pedidos: [pedidoCreado],
                meta
            });
        });

        test("omite estado cuando es 'todos'", async () => {
            apiFetch.mockResolvedValue({
                status: "success",
                data: []
            });

            await obtenerTodosLosPedidos({ estado: "todos", page: 1, limit: 6 });

            expect(apiFetch).toHaveBeenCalledWith("/pedidos/admin?page=1&limit=6");
        });
    });

    describe("obtenerPedidoPorId", () => {
        test("llama a GET /pedidos/:id y retorna el detalle del pedido", async () => {
            apiFetch.mockResolvedValue({
                status: "success",
                data: pedidoCreado
            });

            const resultado = await obtenerPedidoPorId(pedidoCreado._id);

            expect(apiFetch).toHaveBeenCalledWith(`/pedidos/${pedidoCreado._id}`);
            expect(resultado).toEqual(pedidoCreado);
        });

        test("propaga error 403 cuando el pedido pertenece a otro usuario", async () => {
            const error403 = Object.assign(
                new Error("No tenés permisos para visualizar este pedido."),
                { status: 403 }
            );
            apiFetch.mockRejectedValue(error403);

            await expect(obtenerPedidoPorId(pedidoCreado._id)).rejects.toBe(error403);
        });
    });
});
