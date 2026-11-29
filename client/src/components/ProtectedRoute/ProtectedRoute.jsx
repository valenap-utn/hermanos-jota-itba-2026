import PropTypes from "prop-types";
import {Navigate, Outlet, useLocation, useNavigate} from "react-router-dom";
import {ShieldAlert, WifiOff} from "lucide-react";

import {CODIGOS_ERROR_SESION, useAuth} from "../../context/AuthContext";
import ErrorState from "../ErrorState/ErrorState";
import "./ProtectedRoute.styles.css";

function ProtectedRoute({roles, children}) {
    const {
        usuario,
        isAuthenticated,
        cargandoSesion,
        errorSesion,
        restaurarSesion
    } = useAuth();

    const location = useLocation();
    const navigate = useNavigate();

    if (cargandoSesion) {
        return (
            <section className="ruta-protegida container">
                <div
                    className="ruta-protegida__contenido text-center"
                    role="status"
                    aria-live="polite"
                >
                    <div className="spinner-border" aria-hidden="true"/>
                    <p className="texto-principal mt-3 mb-0">
                        Verificando sesión...
                    </p>
                </div>
            </section>
        );
    }

    if (!isAuthenticated) {
        if (errorSesion?.codigo === CODIGOS_ERROR_SESION.RECUPERACION) {
            return (
                <section className="ruta-protegida container">
                    <div className="ruta-protegida__contenido">
                        <ErrorState
                            icono={WifiOff}
                            titulo="No pudimos verificar tu sesión"
                            mensaje={errorSesion.mensaje}
                            textoBoton="Reintentar"
                            onAccion={restaurarSesion}
                            textoSecundario="Iniciar sesión"
                            onAccionSecundaria={() =>
                                navigate("/login", {
                                    replace: true,
                                    state: {from: location}
                                })
                            }
                        />
                    </div>
                </section>
            );
        }

        return (
            <Navigate
                to="/login"
                replace
                state={{from: location}}
            />
        );
    }

    const rolesPermitidos = Array.isArray(roles)
        ? roles
        : roles
            ? [roles]
            : [];

    if (rolesPermitidos.length > 0 && !rolesPermitidos.includes(usuario?.rol)) {
        return (
            <section className="ruta-protegida container">
                <div className="ruta-protegida__contenido">
                    <ErrorState
                        codigo={403}
                        icono={ShieldAlert}
                        titulo="Acceso restringido"
                        mensaje="No tenés permisos para acceder a esta sección. Esta función está reservada para administradores."
                        textoBoton="Volver al catálogo"
                        onAccion={() => navigate("/productos")}
                        textoSecundario="Ir al inicio"
                        onAccionSecundaria={() => navigate("/")}
                    />
                </div>
            </section>
        );
    }

    return children ?? <Outlet/>;
}

ProtectedRoute.propTypes = {
    roles: PropTypes.oneOfType([
        PropTypes.string,
        PropTypes.arrayOf(PropTypes.string)
    ]),
    children: PropTypes.node
};

export default ProtectedRoute;
