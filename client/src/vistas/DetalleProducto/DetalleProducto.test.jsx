import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";

import DetalleProducto from "./DetalleProducto";
import {useAuth} from "../../context/AuthContext";
import {obtenerProductoPorId} from "../../services/productosService";
import {ROLES} from "../../constants/roles";

jest.mock("react-router-dom", () => ({
    Link: ({to, children, ...props}) => <a href={to} {...props}>{children}</a>,
    useNavigate: () => jest.fn(),
    useParams: () => ({id: "507f1f77bcf86cd799439011"})
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: jest.fn()
}));

jest.mock("../../context/CartContext", () => ({
    useCart: () => ({
        carrito: [],
        agregarAlCarrito: jest.fn(),
        sincronizarProducto: jest.fn()
    })
}));

jest.mock("../../context/ToastContext", () => ({
    useToast: () => ({mostrarToast: jest.fn()})
}));

jest.mock("../../services/productosService", () => ({
    obtenerProductoPorId: jest.fn(),
    eliminarProducto: jest.fn()
}));

const productoPrueba = {
    _id: "507f1f77bcf86cd799439011",
    nombre: "Biblioteca Recoleta",
    descripcion: "Madera maciza de petiribí con acabado natural.",
    precio: 620000,
    categoria: "Bibliotecas",
    imagenUrl: "/assets/img/biblioteca.webp",
    medidas: "180 x 90 x 40 cm",
    materiales: "Petiribí",
    stock: 3
};

describe("DetalleProducto - controles administrativos condicionales", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        obtenerProductoPorId.mockResolvedValue(productoPrueba);
    });

    test.each([
        ["visitante no autenticado", {usuario: null, isAuthenticated: false, esAdmin: false}],
        [
            "usuario con rol CLIENTE",
            {
                usuario: {_id: "1", nombre: "Cliente", rol: ROLES.CLIENTE},
                isAuthenticated: true,
                esAdmin: false
            }
        ]
    ])("oculta editar y eliminar para %s", async (_, authState) => {
        useAuth.mockReturnValue(authState);

        render(<DetalleProducto/>);

        expect(
            await screen.findByRole("heading", {name: "Biblioteca Recoleta"})
        ).toBeInTheDocument();

        expect(screen.queryByRole("link", {name: /Editar producto/i})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Eliminar producto/i})).not.toBeInTheDocument();
    });

    test("muestra editar y eliminar para un usuario ADMIN", async () => {
        useAuth.mockReturnValue({
            usuario: {_id: "2", nombre: "Admin", rol: ROLES.ADMIN},
            isAuthenticated: true,
            esAdmin: true
        });

        render(<DetalleProducto/>);

        expect(
            await screen.findByRole("heading", {name: "Biblioteca Recoleta"})
        ).toBeInTheDocument();

        expect(screen.getByRole("link", {name: /Editar producto/i}))
            .toHaveAttribute("href", `/admin/editar-producto/${productoPrueba._id}`);
        expect(screen.getByRole("button", {name: /Eliminar producto/i}))
            .toBeInTheDocument();
    });
});
