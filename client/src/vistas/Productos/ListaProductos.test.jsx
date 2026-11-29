import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";

import ListaProductos from "./ListaProductos";
import {useAuth} from "../../context/AuthContext";
import {obtenerCategorias} from "../../services/categoriasService";
import {obtenerProductos} from "../../services/productosService";
import {ROLES} from "../../constants/roles";

const mockSearchParams = new URLSearchParams();
const mockSetSearchParams = jest.fn();

jest.mock("react-router-dom", () => ({
    Link: ({to, children, ...props}) => <a href={to} {...props}>{children}</a>,
    useNavigate: () => jest.fn(),
    useSearchParams: () => [mockSearchParams, mockSetSearchParams]
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: jest.fn()
}));

jest.mock("../../context/CartContext", () => ({
    useCart: () => ({
        agregarAlCarrito: jest.fn(),
        sincronizarProducto: jest.fn()
    })
}));

jest.mock("../../context/ToastContext", () => ({
    useToast: () => ({mostrarToast: jest.fn()})
}));

jest.mock("../../services/categoriasService", () => ({
    obtenerCategorias: jest.fn()
}));

jest.mock("../../services/productosService", () => ({
    obtenerProductos: jest.fn(),
    eliminarProducto: jest.fn()
}));

const productoPrueba = {
    _id: "507f1f77bcf86cd799439011",
    nombre: "Mesa Pampa",
    precio: 450000,
    categoria: "Mesas",
    imagenUrl: "/assets/img/mesa.webp",
    stock: 4
};

describe("ListaProductos - controles administrativos condicionales", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        obtenerCategorias.mockResolvedValue([{_id: "1", nombre: "Mesas"}]);
        obtenerProductos.mockResolvedValue({
            productos: [productoPrueba],
            meta: {total: 1, totalPages: 1}
        });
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
    ])("oculta los controles administrativos para %s", async (_, authState) => {
        useAuth.mockReturnValue(authState);

        render(<ListaProductos/>);

        expect(await screen.findByText("Mesa Pampa")).toBeInTheDocument();

        expect(screen.queryByRole("link", {name: /Agregar producto/i})).not.toBeInTheDocument();
        expect(screen.queryByRole("link", {name: "Editar Mesa Pampa"})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Eliminar Mesa Pampa"})).not.toBeInTheDocument();
    });

    test("muestra los controles de crear, editar y eliminar para un usuario ADMIN", async () => {
        useAuth.mockReturnValue({
            usuario: {_id: "2", nombre: "Admin", rol: ROLES.ADMIN},
            isAuthenticated: true,
            esAdmin: true
        });

        render(<ListaProductos/>);

        expect(await screen.findByText("Mesa Pampa")).toBeInTheDocument();

        expect(screen.getByRole("link", {name: /Agregar producto/i}))
            .toHaveAttribute("href", "/admin/crear-producto");
        expect(screen.getByRole("link", {name: "Editar Mesa Pampa"}))
            .toHaveAttribute("href", `/admin/editar-producto/${productoPrueba._id}`);
        expect(screen.getByRole("button", {name: "Eliminar Mesa Pampa"}))
            .toBeInTheDocument();
    });
});
