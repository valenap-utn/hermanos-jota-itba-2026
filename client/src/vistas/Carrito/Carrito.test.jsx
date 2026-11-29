import {act, render, screen, waitFor, within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import Carrito from "./Carrito";
import Header from "../../components/Header/Header";
import {CARRITO_STORAGE_KEY, CartProvider} from "../../context/CartContext";
import {obtenerProductos} from "../../services/productosService";
import {crearPedido} from "../../services/pedidosService";

const mockNavigate = jest.fn();
const mockMostrarToast = jest.fn();
let mockAuthState;

jest.mock("react-router-dom", () => ({
    Link: ({to, children, ...props}) => (
        <a href={to} {...props}>{children}</a>
    ),
    NavLink: ({to, children, className, end: _end, ...props}) => {
        const resolvedClass = typeof className === "function"
            ? className({isActive: false})
            : className;
        return <a href={to} className={resolvedClass} {...props}>{children}</a>;
    },
    useLocation: () => ({pathname: "/carrito"}),
    useNavigate: () => mockNavigate
}));

jest.mock("../../context/AuthContext", () => ({
    useAuth: () => mockAuthState
}));

jest.mock("../../context/ToastContext", () => ({
    useToast: () => ({mostrarToast: mockMostrarToast})
}));

jest.mock("../../services/productosService", () => ({
    obtenerProductos: jest.fn()
}));

jest.mock("../../services/pedidosService", () => ({
    crearPedido: jest.fn()
}));

const sillaCordoba = {
    _id: "507f1f77bcf86cd799439011",
    nombre: "Silla Córdoba",
    precio: 120000,
    imagenUrl: "/assets/img/silla-cordoba.webp",
    categoria: "Sillas",
    stock: 2
};

const mesaPampa = {
    _id: "507f1f77bcf86cd799439012",
    nombre: "Mesa Comedor Pampa",
    precio: 450000,
    imagenUrl: "/assets/img/mesa-comedor-pampa.webp",
    categoria: "Mesas",
    stock: 5
};

const usuarioCliente = {
    _id: "507f1f77bcf86cd799439099",
    nombre: "Dante",
    email: "dante@example.com",
    rol: "CLIENTE"
};

function crearEstadoAuth(overrides = {}) {
    return {
        usuario: null,
        token: null,
        isAuthenticated: false,
        esAdmin: false,
        cargandoSesion: false,
        errorSesion: null,
        sesionExpirada: false,
        iniciarSesion: jest.fn(),
        cerrarSesion: jest.fn(),
        restaurarSesion: jest.fn(),
        limpiarSesionExpirada: jest.fn(),
        ...overrides
    };
}

function promesaPendiente() {
    let resolver;
    let rechazar;
    const promesa = new Promise((resolve, reject) => {
        resolver = resolve;
        rechazar = reject;
    });
    return {promesa, resolver, rechazar};
}

function renderizarHeaderYCarrito() {
    return render(
        <CartProvider>
            <Header/>
            <Carrito/>
        </CartProvider>
    );
}

describe("Integración Carrito y Header con useCart()", () => {
    beforeEach(() => {
        localStorage.clear();
        jest.resetAllMocks();
        mockAuthState = crearEstadoAuth();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        localStorage.clear();
    });

    test("sincroniza cantidades, tope de stock, total y badge del Header sin prop drilling", async () => {
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([
                {id: sillaCordoba._id, cantidad: 1},
                {id: mesaPampa._id, cantidad: 1}
            ])
        );
        obtenerProductos.mockResolvedValueOnce({
            productos: [sillaCordoba, mesaPampa]
        });

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        expect(screen.getAllByRole("link", {name: "Carrito, 2 productos"}))
            .toHaveLength(2);

        const totalInicial = (120000 + 450000).toLocaleString("es-AR");
        expect(
            screen.getByRole("button", {
                name: `Finalizar compra por un total de $${totalInicial}`
            })
        ).toBeInTheDocument();

        const btnAumentarSilla = screen.getByRole("button", {
            name: "Aumentar cantidad de Silla Córdoba"
        });
        userEvent.click(btnAumentarSilla);

        expect(screen.getAllByRole("link", {name: "Carrito, 3 productos"}))
            .toHaveLength(2);
        expect(btnAumentarSilla).toBeDisabled();

        const totalActualizado = (120000 * 2 + 450000).toLocaleString("es-AR");
        expect(
            screen.getByRole("button", {
                name: `Finalizar compra por un total de $${totalActualizado}`
            })
        ).toBeInTheDocument();
    });

    test("permite eliminar un producto desde el modal y actualiza Header y estado vacío", async () => {
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([{id: sillaCordoba._id, cantidad: 1}])
        );
        obtenerProductos.mockResolvedValueOnce({productos: [sillaCordoba]});

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        userEvent.click(
            screen.getByRole("button", {name: "Eliminar Silla Córdoba del carrito"})
        );
        userEvent.click(screen.getByRole("button", {name: "Eliminar"}));

        await waitFor(() => {
            expect(
                screen.getByRole("heading", {name: "Tu selección aún está vacía"})
            ).toBeInTheDocument();
        });

        expect(screen.getAllByRole("link", {name: "Carrito, 0 productos"}))
            .toHaveLength(2);
    });
});

describe("Flujo de checkout y confirmación de compra", () => {
    beforeEach(() => {
        localStorage.clear();
        jest.resetAllMocks();
        mockAuthState = crearEstadoAuth({
            usuario: usuarioCliente,
            token: "jwt-valido",
            isAuthenticated: true
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
        localStorage.clear();
    });

    test("redirige a /login guardando retorno a /carrito si el usuario no está autenticado", async () => {
        mockAuthState = crearEstadoAuth({isAuthenticated: false});
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([{id: sillaCordoba._id, cantidad: 1}])
        );
        obtenerProductos.mockResolvedValueOnce({productos: [sillaCordoba]});

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        userEvent.click(
            screen.getByRole("button", {name: /Finalizar compra/i})
        );

        expect(crearPedido).not.toHaveBeenCalled();
        expect(mockMostrarToast).toHaveBeenCalledWith(
            "Iniciá sesión para finalizar tu compra.",
            "info"
        );
        expect(mockNavigate).toHaveBeenCalledWith("/login", {
            state: {from: "/carrito"}
        });
        expect(JSON.parse(localStorage.getItem(CARRITO_STORAGE_KEY))).toEqual([
            {id: sillaCordoba._id, cantidad: 1}
        ]);
    });

    test("deshabilita el checkout mientras la sesión se está restaurando", async () => {
        mockAuthState = crearEstadoAuth({cargandoSesion: true});
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([{id: sillaCordoba._id, cantidad: 1}])
        );
        obtenerProductos.mockResolvedValueOnce({productos: [sillaCordoba]});

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        const botonComprar = screen.getByRole("button", {name: /Finalizar compra/i});
        expect(botonComprar).toBeDisabled();

        userEvent.click(botonComprar);

        expect(crearPedido).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test("evita doble submit, muestra confirmación con pedido persistido, vacía tras 201 y refresca stock", async () => {
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([
                {id: sillaCordoba._id, cantidad: 2},
                {id: mesaPampa._id, cantidad: 1}
            ])
        );
        obtenerProductos
            .mockResolvedValueOnce({productos: [sillaCordoba, mesaPampa]})
            .mockResolvedValueOnce({
                productos: [
                    {...sillaCordoba, stock: 0},
                    {...mesaPampa, stock: 4}
                ]
            });

        const pedidoEnVuelo = promesaPendiente();
        crearPedido.mockReturnValueOnce(pedidoEnVuelo.promesa);

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        const botonComprar = screen.getByRole("button", {name: /Finalizar compra/i});
        userEvent.click(botonComprar);
        userEvent.click(botonComprar);

        expect(crearPedido).toHaveBeenCalledTimes(1);
        expect(crearPedido).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({id: sillaCordoba._id, cantidad: 2}),
                expect.objectContaining({id: mesaPampa._id, cantidad: 1})
            ])
        );

        // Estado de carga activo y carrito todavía intacto antes del 201
        const botonProcesando = screen.getByRole("button", {name: "Procesando compra"});
        expect(botonProcesando).toBeDisabled();
        expect(botonProcesando).toHaveAttribute("aria-busy", "true");
        expect(
            screen.getByRole("button", {name: "Eliminar Silla Córdoba del carrito"})
        ).toBeDisabled();
        expect(screen.getAllByRole("link", {name: "Carrito, 3 productos"}))
            .toHaveLength(2);

        const pedidoPersistido = {
            _id: "6601a2b3c4d5e6f708192a3b",
            estado: "confirmado",
            createdAt: "2026-11-28T22:15:00.000Z",
            total: 690000,
            items: [
                {
                    producto: sillaCordoba._id,
                    nombre: "Silla Córdoba",
                    precio: 120000,
                    cantidad: 2,
                    subtotal: 240000
                },
                {
                    producto: mesaPampa._id,
                    nombre: "Mesa Comedor Pampa",
                    precio: 450000,
                    cantidad: 1,
                    subtotal: 450000
                }
            ]
        };

        await act(async () => {
            pedidoEnVuelo.resolver(pedidoPersistido);
        });

        const dialogo = await screen.findByRole("dialog", {name: "¡Pedido confirmado!"});
        expect(dialogo).toBeInTheDocument();
        expect(within(dialogo).getByText(pedidoPersistido._id)).toBeInTheDocument();
        expect(within(dialogo).getByText("Confirmado")).toBeInTheDocument();
        expect(within(dialogo).getByText("Silla Córdoba")).toBeInTheDocument();
        expect(within(dialogo).getByText("Mesa Comedor Pampa")).toBeInTheDocument();
        expect(
            within(dialogo).getByText(`$${(690000).toLocaleString("es-AR")}`)
        ).toBeInTheDocument();

        // Carrito vaciado inmediatamente tras 201 y stock refrescado en CartContext
        await waitFor(() => {
            expect(obtenerProductos).toHaveBeenCalledTimes(2);
        });
        expect(screen.getAllByRole("link", {name: "Carrito, 0 productos"}))
            .toHaveLength(2);
        expect(JSON.parse(localStorage.getItem(CARRITO_STORAGE_KEY))).toEqual([]);

        userEvent.click(
            within(dialogo).getByRole("button", {name: "Continuar explorando"})
        );

        await waitFor(() => {
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });
        expect(
            screen.getByRole("heading", {name: "Tu selección aún está vacía"})
        ).toBeInTheDocument();
    });

    test.each([
        [
            400,
            'Stock insuficiente para "Silla Córdoba". Stock disponible: 1, solicitado: 2.'
        ],
        [
            409,
            'No fue posible reservar stock para "Silla Córdoba". Stock insuficiente o modificado concurrentemente.'
        ]
    ])(
        "mantiene el carrito intacto, muestra el error y refresca stock ante error %i",
        async (status, mensaje) => {
            localStorage.setItem(
                CARRITO_STORAGE_KEY,
                JSON.stringify([{id: sillaCordoba._id, cantidad: 2}])
            );
            obtenerProductos
                .mockResolvedValueOnce({productos: [sillaCordoba]})
                .mockResolvedValueOnce({productos: [{...sillaCordoba, stock: 1}]});

            crearPedido.mockRejectedValueOnce(
                Object.assign(new Error(mensaje), {status})
            );

            renderizarHeaderYCarrito();

            expect(await screen.findByRole("heading", {name: "Tu carrito"}))
                .toBeInTheDocument();

            userEvent.click(
                screen.getByRole("button", {name: /Finalizar compra/i})
            );

            expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

            // Carrito intacto y botón rehabilitado
            expect(screen.getAllByRole("link", {name: "Carrito, 2 productos"}))
                .toHaveLength(2);
            expect(JSON.parse(localStorage.getItem(CARRITO_STORAGE_KEY))).toEqual([
                {id: sillaCordoba._id, cantidad: 2}
            ]);
            expect(
                screen.getByRole("button", {name: /Finalizar compra/i})
            ).toBeEnabled();

            // Stock actualizado en segundo plano
            await waitFor(() => {
                expect(obtenerProductos).toHaveBeenCalledTimes(2);
            });
            expect(
                await screen.findByText("Stock insuficiente (disponible: 1)")
            ).toBeInTheDocument();

            // Ajustar cantidad limpia el error de compra
            userEvent.click(
                screen.getByRole("button", {name: "Disminuir cantidad de Silla Córdoba"})
            );
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        }
    );

    test("redirige a /login sin vaciar el carrito cuando el servidor responde 401 por sesión expirada", async () => {
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([{id: sillaCordoba._id, cantidad: 1}])
        );
        obtenerProductos.mockResolvedValueOnce({productos: [sillaCordoba]});

        crearPedido.mockRejectedValueOnce(
            Object.assign(new Error("Tu sesión expiró."), {
                status: 401,
                sesionExpirada: true
            })
        );

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        userEvent.click(
            screen.getByRole("button", {name: /Finalizar compra/i})
        );

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith("/login", {
                state: {from: "/carrito"}
            });
        });

        expect(mockMostrarToast).not.toHaveBeenCalled();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem(CARRITO_STORAGE_KEY))).toEqual([
            {id: sillaCordoba._id, cantidad: 1}
        ]);
    });

    test("muestra error recuperable y mantiene el carrito intacto ante fallo de red", async () => {
        localStorage.setItem(
            CARRITO_STORAGE_KEY,
            JSON.stringify([{id: sillaCordoba._id, cantidad: 1}])
        );
        obtenerProductos.mockResolvedValueOnce({productos: [sillaCordoba]});
        crearPedido.mockRejectedValueOnce(new Error("Error de red"));

        renderizarHeaderYCarrito();

        expect(await screen.findByRole("heading", {name: "Tu carrito"}))
            .toBeInTheDocument();

        userEvent.click(
            screen.getByRole("button", {name: /Finalizar compra/i})
        );

        expect(await screen.findByRole("alert")).toHaveTextContent("Error de red");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem(CARRITO_STORAGE_KEY))).toEqual([
            {id: sillaCordoba._id, cantidad: 1}
        ]);
        expect(
            screen.getByRole("button", {name: /Finalizar compra/i})
        ).toBeEnabled();
    });
});
