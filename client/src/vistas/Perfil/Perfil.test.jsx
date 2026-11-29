import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import Perfil from "./Perfil";

const mockNavigate = jest.fn();
const mockMostrarToast = jest.fn();
const mockCerrarSesion = jest.fn();
let mockAuthState;

jest.mock("react-router-dom", () => ({
    Link: ({ to, children, ...props }) => (
        <a href={to} {...props}>{children}</a>
    ),
    useNavigate: () => mockNavigate
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: () => mockAuthState
}));

jest.mock("../../context/ToastContext", () => ({
    useToast: () => ({ mostrarToast: mockMostrarToast })
}));

describe("Perfil", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        mockCerrarSesion.mockReturnValue(true);
        mockAuthState = {
            usuario: {
                _id: "507f1f77bcf86cd799439011",
                nombre: "Valentina Andrada",
                email: "valen@example.com",
                rol: "CLIENTE"
            },
            esAdmin: false,
            cerrarSesion: mockCerrarSesion
        };
    });

    test("muestra datos personales sin duplicar nombre ni rol, enlace a Mis pedidos y oculta accesos admin para CLIENTE", () => {
        render(<Perfil />);

        expect(screen.getByRole("heading", { name: "Mi perfil" })).toBeInTheDocument();
        expect(screen.getAllByText("Valentina Andrada")).toHaveLength(1);
        expect(screen.getAllByText("Cliente")).toHaveLength(1);
        expect(screen.getByText("valen@example.com")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Mis pedidos/i })).toHaveAttribute("href", "/mis-pedidos");
        expect(screen.queryByRole("link", { name: /Mi carrito/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Explorar catálogo/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Pedidos de clientes/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Agregar producto/i })).not.toBeInTheDocument();
    });

    test("muestra herramientas de administración y oculta Mis pedidos para rol ADMIN", () => {
        mockAuthState = {
            ...mockAuthState,
            usuario: {
                ...mockAuthState.usuario,
                rol: "ADMIN"
            },
            esAdmin: true
        };

        render(<Perfil />);

        expect(screen.getAllByText("Administrador")).toHaveLength(1);
        expect(screen.queryByRole("link", { name: /Mis pedidos/i })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Pedidos de clientes/i }))
            .toHaveAttribute("href", "/admin/pedidos");
        expect(screen.getByRole("link", { name: /Agregar producto/i }))
            .toHaveAttribute("href", "/admin/crear-producto");
    });

    test("permite cerrar sesión desde el perfil", () => {
        render(<Perfil />);

        userEvent.click(screen.getByRole("button", { name: /Cerrar sesión/i }));

        expect(mockCerrarSesion).toHaveBeenCalledTimes(1);
        expect(mockMostrarToast).toHaveBeenCalledWith(
            "Cerraste sesión correctamente.",
            "success"
        );
        expect(mockNavigate).toHaveBeenCalledWith("/", { replace: true });
    });
});
