import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import MisPedidos from "./MisPedidos";
import { obtenerMisPedidos } from "../../services/pedidosService";

let mockAuthState;
let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = jest.fn();

jest.mock("react-router-dom", () => ({
    Link: ({ to, children, ...props }) => (
        <a href={to} {...props}>{children}</a>
    ),
    Navigate: ({ to }) => <div data-testid="navigate-redirect" data-to={to} />,
    useSearchParams: () => [mockSearchParams, mockSetSearchParams]
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: () => mockAuthState
}));

jest.mock("../../services/pedidosService", () => ({
    obtenerMisPedidos: jest.fn()
}));

const pedidoEjemplo = {
    _id: "6601a2b3c4d5e6f708192a3b",
    estado: "confirmado",
    total: 240000,
    createdAt: "2026-11-28T22:00:00.000Z",
    items: [
        {
            producto: "507f1f77bcf86cd799439012",
            nombre: "Silla Córdoba",
            precio: 120000,
            cantidad: 2,
            subtotal: 240000
        }
    ]
};

describe("MisPedidos", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        window.scrollTo = jest.fn();
        mockSearchParams = new URLSearchParams();
        mockAuthState = {
            usuario: {
                _id: "507f1f77bcf86cd799439011",
                nombre: "Dante",
                email: "dante@example.com",
                rol: "CLIENTE"
            },
            esAdmin: false
        };
    });

    test("muestra el historial paginado y permite cambiar de página", async () => {
        obtenerMisPedidos.mockResolvedValueOnce({
            pedidos: [pedidoEjemplo],
            meta: { total: 8, page: 1, limit: 6, totalPages: 2 }
        });

        render(<MisPedidos />);

        expect(screen.getByRole("status")).toBeInTheDocument();

        expect(await screen.findByText(`Pedido #${pedidoEjemplo._id}`)).toBeInTheDocument();
        expect(obtenerMisPedidos).toHaveBeenCalledWith({ page: 1, limit: 6 });
        expect(screen.getByText(/2 × Silla Córdoba/)).toBeInTheDocument();
        expect(screen.getByText("Confirmado")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Ver detalle/i }))
            .toHaveAttribute("href", `/mis-pedidos/${pedidoEjemplo._id}`);

        userEvent.click(screen.getByRole("button", { name: "Ir a la página 2" }));

        expect(mockSetSearchParams).toHaveBeenCalledTimes(1);
        expect(mockSetSearchParams.mock.calls[0][0].get("page")).toBe("2");
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    });

    test("muestra estado vacío cuando el usuario no tiene compras", async () => {
        obtenerMisPedidos.mockResolvedValueOnce({
            pedidos: [],
            meta: { total: 0, page: 1, limit: 6, totalPages: 1 }
        });

        render(<MisPedidos />);

        expect(await screen.findByText(/Todavía no realizaste pedidos/i)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Explorar catálogo/i }))
            .toHaveAttribute("href", "/productos");
    });

    test("muestra error con reintento ante falla de carga", async () => {
        obtenerMisPedidos
            .mockRejectedValueOnce(new Error("Error de conexión"))
            .mockResolvedValueOnce({
                pedidos: [pedidoEjemplo],
                meta: { total: 1, page: 1, limit: 6, totalPages: 1 }
            });

        render(<MisPedidos />);

        expect(await screen.findByText("No pudimos cargar tus pedidos")).toBeInTheDocument();

        userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

        await waitFor(() => {
            expect(screen.getByText(`Pedido #${pedidoEjemplo._id}`)).toBeInTheDocument();
        });
        expect(obtenerMisPedidos).toHaveBeenCalledTimes(2);
    });

    test("redirige al panel de pedidos de clientes si accede un usuario ADMIN", () => {
        mockAuthState = {
            ...mockAuthState,
            usuario: {
                ...mockAuthState.usuario,
                rol: "ADMIN"
            },
            esAdmin: true
        };

        render(<MisPedidos />);

        expect(screen.getByTestId("navigate-redirect"))
            .toHaveAttribute("data-to", "/admin/pedidos");
        expect(obtenerMisPedidos).not.toHaveBeenCalled();
    });
});
