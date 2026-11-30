import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import DetallePedido from "./DetallePedido";
import { obtenerPedidoPorId } from "../../services/pedidosService";
import { PLACEHOLDER_IMAGEN } from "../../config/imagenes";

const mockNavigate = jest.fn();
let mockParams = { id: "6601a2b3c4d5e6f708192a3b" };
let mockLocationState = null;
let mockEsAdmin = false;

jest.mock("react-router-dom", () => ({
    Link: ({ to, children, ...props }) => (
        <a href={to} {...props}>{children}</a>
    ),
    useParams: () => mockParams,
    useLocation: () => ({ state: mockLocationState }),
    useNavigate: () => mockNavigate
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: () => ({ esAdmin: mockEsAdmin })
}));

jest.mock("../../services/pedidosService", () => ({
    obtenerPedidoPorId: jest.fn()
}));

const pedidoDetallado = {
    _id: "6601a2b3c4d5e6f708192a3b",
    estado: "confirmado",
    total: 300000,
    createdAt: "2026-11-28T22:00:00.000Z",
    usuario: {
        _id: "507f1f77bcf86cd799439011",
        nombre: "Dante Medici",
        email: "dante@example.com",
        rol: "CLIENTE"
    },
    items: [
        {
            producto: {
                _id: "507f1f77bcf86cd799439012",
                nombre: "Silla Córdoba",
                precio: 120000,
                imagenUrl: "/assets/img/silla.webp"
            },
            nombre: "Silla Córdoba",
            precio: 120000,
            cantidad: 2,
            subtotal: 240000
        },
        {
            producto: null,
            nombre: "Banqueta Discontinuada",
            precio: 60000,
            cantidad: 1,
            subtotal: 60000
        }
    ]
};

describe("DetallePedido", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        mockParams = { id: pedidoDetallado._id };
        mockLocationState = null;
        mockEsAdmin = false;
    });

    test("muestra el detalle completo incluyendo fallback para productos eliminados", async () => {
        obtenerPedidoPorId.mockResolvedValueOnce(pedidoDetallado);

        render(<DetallePedido />);

        expect(await screen.findByRole("heading", { name: "Detalle del pedido" }))
            .toBeInTheDocument();
        expect(screen.getByText(/Dante Medici \(dante@example\.com\)/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Silla Córdoba" }))
            .toHaveAttribute("href", "/productos/507f1f77bcf86cd799439012");
        expect(screen.getByText("Banqueta Discontinuada")).toBeInTheDocument();

        const imagenDiscontinuada = screen.getByAltText("Banqueta Discontinuada");
        expect(imagenDiscontinuada).toHaveAttribute("src", PLACEHOLDER_IMAGEN);
    });

    test("muestra pantalla Error 403 cuando el backend rechaza acceso a un pedido ajeno", async () => {
        const error403 = Object.assign(
            new Error("No tenés permisos para visualizar este pedido."),
            { status: 403 }
        );
        obtenerPedidoPorId.mockRejectedValueOnce(error403);

        render(<DetallePedido />);

        expect(await screen.findByText("Error 403")).toBeInTheDocument();
        expect(screen.getByText("Acceso restringido")).toBeInTheDocument();
        expect(screen.getByText(/No tenés permisos para visualizar este pedido/i))
            .toBeInTheDocument();
    });

    test("muestra Pedido no encontrado ante 404 y respeta retorno seguro a /admin/pedidos", async () => {
        mockLocationState = { volverA: "/admin/pedidos" };
        obtenerPedidoPorId.mockRejectedValueOnce(
            Object.assign(new Error("No encontrado"), { status: 404 })
        );

        render(<DetallePedido />);

        expect(await screen.findByText("Pedido no encontrado")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Volver a pedidos de clientes" }))
            .toBeInTheDocument();
    });
});
