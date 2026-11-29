import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import ProtectedRoute from "./ProtectedRoute";
import {CODIGOS_ERROR_SESION, useAuth} from "../../context/AuthContext";
import {ROLES} from "../../constants/roles";

const mockNavigate = jest.fn();
const mockLocation = {
    pathname: "/admin/crear-producto",
    search: "?origen=catalogo",
    hash: ""
};

jest.mock("react-router-dom", () => ({
    Navigate: ({to, replace, state}) => (
        <div
            data-testid="navigate-redirect"
            data-to={to}
            data-replace={String(Boolean(replace))}
            data-from={state?.from ? `${state.from.pathname}${state.from.search || ""}` : ""}
        />
    ),
    Outlet: () => <div data-testid="outlet-protegido">Contenido Outlet</div>,
    useLocation: () => mockLocation,
    useNavigate: () => mockNavigate
}));

jest.mock("../../context/AuthContext", () => ({
    CODIGOS_ERROR_SESION: {
        RECUPERACION: "RECUPERACION",
        PERSISTENCIA: "PERSISTENCIA",
        ELIMINACION: "ELIMINACION"
    },
    useAuth: jest.fn()
}));

const clientePrueba = {
    _id: "507f1f77bcf86cd799439011",
    nombre: "Cliente Prueba",
    email: "cliente@example.com",
    rol: ROLES.CLIENTE
};

const adminPrueba = {
    _id: "507f1f77bcf86cd799439012",
    nombre: "Admin Prueba",
    email: "admin@example.com",
    rol: ROLES.ADMIN
};

function configurarAuth(overrides = {}) {
    useAuth.mockReturnValue({
        usuario: null,
        isAuthenticated: false,
        cargandoSesion: false,
        errorSesion: null,
        restaurarSesion: jest.fn(),
        ...overrides
    });
}

describe("ProtectedRoute", () => {
    beforeEach(() => {
        jest.resetAllMocks();
    });

    test("espera a que cargandoSesion termine sin redirigir", () => {
        configurarAuth({cargandoSesion: true});

        render(
            <ProtectedRoute roles={[ROLES.ADMIN]}>
                <div>Panel Admin</div>
            </ProtectedRoute>
        );

        expect(screen.getByRole("status")).toHaveTextContent("Verificando sesión...");
        expect(screen.queryByTestId("navigate-redirect")).not.toBeInTheDocument();
        expect(screen.queryByText("Panel Admin")).not.toBeInTheDocument();
    });

    test("redirige a /login preservando la ruta de retorno cuando no hay sesión", () => {
        configurarAuth({isAuthenticated: false, cargandoSesion: false});

        render(<ProtectedRoute roles={[ROLES.ADMIN]}/>);

        const redirect = screen.getByTestId("navigate-redirect");
        expect(redirect).toHaveAttribute("data-to", "/login");
        expect(redirect).toHaveAttribute("data-replace", "true");
        expect(redirect).toHaveAttribute("data-from", "/admin/crear-producto?origen=catalogo");
    });

    test("muestra error con opción de reintento si falló la recuperación de sesión por red", () => {
        const restaurarSesion = jest.fn();
        configurarAuth({
            isAuthenticated: false,
            cargandoSesion: false,
            errorSesion: {
                codigo: CODIGOS_ERROR_SESION.RECUPERACION,
                mensaje: "Comprobá tu conexión e intentá nuevamente."
            },
            restaurarSesion
        });

        render(<ProtectedRoute roles={[ROLES.ADMIN]}/>);

        expect(screen.getByText("No pudimos verificar tu sesión")).toBeInTheDocument();
        expect(screen.queryByTestId("navigate-redirect")).not.toBeInTheDocument();

        userEvent.click(screen.getByRole("button", {name: "Reintentar"}));
        expect(restaurarSesion).toHaveBeenCalledTimes(1);

        userEvent.click(screen.getByRole("button", {name: "Iniciar sesión"}));
        expect(mockNavigate).toHaveBeenCalledWith("/login", {
            replace: true,
            state: {from: mockLocation}
        });
    });

    test("muestra pantalla de acceso restringido con código 403 cuando el rol no está autorizado", () => {
        configurarAuth({
            usuario: clientePrueba,
            isAuthenticated: true,
            cargandoSesion: false
        });

        render(
            <ProtectedRoute roles={[ROLES.ADMIN]}>
                <div>Panel Admin</div>
            </ProtectedRoute>
        );

        expect(screen.getByText("Error 403")).toBeInTheDocument();
        expect(screen.getByText("Acceso restringido")).toBeInTheDocument();
        expect(screen.queryByText("Panel Admin")).not.toBeInTheDocument();
        expect(screen.queryByTestId("navigate-redirect")).not.toBeInTheDocument();

        userEvent.click(screen.getByRole("button", {name: "Volver al catálogo"}));
        expect(mockNavigate).toHaveBeenCalledWith("/productos");

        userEvent.click(screen.getByRole("button", {name: "Ir al inicio"}));
        expect(mockNavigate).toHaveBeenCalledWith("/");
    });

    test("renderiza Outlet cuando el usuario tiene el rol requerido", () => {
        configurarAuth({
            usuario: adminPrueba,
            isAuthenticated: true,
            cargandoSesion: false
        });

        render(<ProtectedRoute roles={[ROLES.ADMIN]}/>);

        expect(screen.getByTestId("outlet-protegido")).toBeInTheDocument();
        expect(screen.queryByText("Error 403")).not.toBeInTheDocument();
    });

    test("permite acceso a cualquier usuario autenticado cuando no se especifican roles", () => {
        configurarAuth({
            usuario: clientePrueba,
            isAuthenticated: true,
            cargandoSesion: false
        });

        render(
            <ProtectedRoute>
                <div>Contenido Privado</div>
            </ProtectedRoute>
        );

        expect(screen.getByText("Contenido Privado")).toBeInTheDocument();
    });
});
