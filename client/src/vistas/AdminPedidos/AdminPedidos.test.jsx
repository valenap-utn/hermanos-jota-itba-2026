import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import AdminPedidos from "./AdminPedidos";
import { obtenerTodosLosPedidos } from "../../services/pedidosService";

jest.mock("react-router-dom", () => ({
    Link: ({ to, children, ...props }) => (
        <a href={to} {...props}>{children}</a>
    )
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
    },
    {
        _id: "6601a2b3c4d5e6f708192a32",
        estado: "enviado",
        total: 50000,
        createdAt: "2026-11-27T18:00:00.000Z",
        usuario: {
            _id: "507f1f77bcf86cd799439012",
            nombre: "Carlos Pérez",
            email: "carlos@example.com",
            rol: "CLIENTE"
        },
        items: [
            {
                producto: "507f1f77bcf86cd799439022",
                nombre: "Silla Pampa",
                precio: 50000,
                cantidad: 1,
                subtotal: 50000
            }
        ]
    }
];

describe("AdminPedidos", () => {
    beforeEach(() => {
        jest.resetAllMocks();
    });

    test("lista pedidos de todos los clientes y permite filtrar por búsqueda y estado", async () => {
        obtenerTodosLosPedidos.mockResolvedValueOnce(pedidosGlobales);

        render(<AdminPedidos />);

        expect(await screen.findByText("María López")).toBeInTheDocument();
        expect(screen.getByText("Carlos Pérez")).toBeInTheDocument();

        userEvent.type(
            screen.getByLabelText(/Buscar pedidos por cliente, email o n\.º de pedido/i),
            "carlos"
        );

        expect(screen.queryByText("María López")).not.toBeInTheDocument();
        expect(screen.getByText("Carlos Pérez")).toBeInTheDocument();

        userEvent.selectOptions(screen.getByLabelText("Filtrar por estado"), "confirmado");
        expect(
            screen.getByText(/No se encontraron pedidos que coincidan con los filtros aplicados/i)
        ).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Mis pedidos/i })).not.toBeInTheDocument();
    });

    test("muestra estado vacío cuando no hay pedidos registrados", async () => {
        obtenerTodosLosPedidos.mockResolvedValueOnce([]);

        render(<AdminPedidos />);

        expect(await screen.findByText(/Aún no hay pedidos registrados/i)).toBeInTheDocument();
    });
});
