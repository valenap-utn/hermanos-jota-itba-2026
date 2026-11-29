import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import AdminPedidos from "./AdminPedidos";
import { obtenerTodosLosPedidos } from "../../services/pedidosService";

let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = jest.fn();

jest.mock("react-router-dom", () => ({
    Link: ({ to, children, ...props }) => (
        <a href={to} {...props}>{children}</a>
    ),
    useSearchParams: () => [mockSearchParams, mockSetSearchParams]
}));

jest.mock("../../services/pedidosService", () => ({
    obtenerTodosLosPedidos: jest.fn()
}));

const pedidosGlobales = [
    {
        _id: "6601a2b3c4d5e6f708192a31",
        estado: "confirmado",
        total: 100000,
        createdAt: "2026-11-28T22:00:00.000Z",
        usuario: {
            _id: "507f1f77bcf86cd799439011",
            nombre: "María López",
            email: "maria@example.com",
            rol: "CLIENTE"
        },
        items: [
            {
                producto: "507f1f77bcf86cd799439021",
                nombre: "Mesa Roble",
                precio: 100000,
                cantidad: 1,
                subtotal: 100000
            }
        ]
    }
];

describe("AdminPedidos", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        window.scrollTo = jest.fn();
        mockSearchParams = new URLSearchParams();
    });

    test("consulta pedidos paginados con filtros desde query params, muestra métricas reales y pagina", async () => {
        obtenerTodosLosPedidos.mockResolvedValueOnce({
            pedidos: pedidosGlobales,
            meta: {
                total: 9,
                page: 1,
                limit: 6,
                totalPages: 2,
                montoTotal: 450000
            }
        });

        render(<AdminPedidos />);

        expect(await screen.findByText("María López")).toBeInTheDocument();
        expect(obtenerTodosLosPedidos).toHaveBeenCalledWith({
            page: 1,
            limit: 6,
            estado: "todos",
            busqueda: ""
        });
        expect(screen.getByText("9")).toBeInTheDocument();
        expect(screen.getByText("$450.000")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Mis pedidos/i })).not.toBeInTheDocument();

        userEvent.click(screen.getByRole("button", { name: "Ir a la página 2" }));
        expect(mockSetSearchParams.mock.calls[0][0].get("page")).toBe("2");

        userEvent.selectOptions(screen.getByLabelText("Filtrar por estado"), "enviado");
        const paramsEstado = mockSetSearchParams.mock.calls[1][0];
        expect(paramsEstado.get("estado")).toBe("enviado");
        expect(paramsEstado.get("page")).toBeNull();

        userEvent.type(
            screen.getByLabelText(/Buscar pedidos por cliente, email o n\.º de pedido/i),
            "carlos"
        );

        await waitFor(() => {
            expect(mockSetSearchParams).toHaveBeenCalledTimes(3);
        });
        expect(mockSetSearchParams.mock.calls[2][0].get("busqueda")).toBe("carlos");
    });

    test("muestra estado vacío cuando no hay pedidos registrados", async () => {
        obtenerTodosLosPedidos.mockResolvedValueOnce({
            pedidos: [],
            meta: { total: 0, page: 1, limit: 6, totalPages: 1, montoTotal: 0 }
        });

        render(<AdminPedidos />);

        expect(await screen.findByText(/Aún no hay pedidos registrados/i)).toBeInTheDocument();
    });
});
