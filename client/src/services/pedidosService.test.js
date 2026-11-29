import { apiFetch } from "./apiClient";
import { crearPedido } from "./pedidosService";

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
});
