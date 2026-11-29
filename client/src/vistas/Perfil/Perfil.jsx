import { Link, useNavigate } from "react-router-dom";
import {
    ChevronRight,
    ClipboardList,
    LogOut,
    Package,
    Plus,
    ShieldCheck,
    UserRound
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ROLES } from "../../constants/roles";
import "./Perfil.styles.css";

function Perfil() {
    const { usuario, esAdmin, cerrarSesion } = useAuth();
    const { mostrarToast } = useToast();
    const navigate = useNavigate();

    if (!usuario) {
        return null;
    }

    const etiquetaRol = usuario.rol === ROLES.ADMIN ? "Administrador" : "Cliente";

    const manejarLogout = () => {
        const sesionEliminada = cerrarSesion();

        if (sesionEliminada) {
            mostrarToast("Cerraste sesión correctamente.", "success");
        } else {
            mostrarToast(
                "No se pudo eliminar la sesión almacenada. Es posible que se recupere al recargar la página.",
                "error"
            );
        }

        navigate("/", { replace: true });
    };

    const accesos = esAdmin
        ? [
            {
                to: "/admin/pedidos",
                icono: ClipboardList,
                titulo: "Pedidos de clientes",
                detalle: "Consultar y filtrar todas las órdenes registradas en la tienda"
            },
            {
                to: "/admin/crear-producto",
                icono: Plus,
                titulo: "Agregar producto",
                detalle: "Incorporar una nueva pieza al catálogo"
            }
        ]
        : [
            {
                to: "/mis-pedidos",
                icono: Package,
                titulo: "Mis pedidos",
                detalle: "Ver historial y comprobantes de tus compras"
            }
        ];

    return (
        <section className="perfil-pagina container" aria-labelledby="perfil-titulo">
            <div className="perfil-contenedor">
                <header className="perfil-encabezado">
                    <h1 id="perfil-titulo" className="texto-titulo-elegante perfil-titulo">
                        Mi perfil
                    </h1>
                </header>

                <article className="perfil-panel" aria-labelledby="perfil-nombre-usuario">
                    <div className="perfil-identidad">
                        <div className="perfil-avatar" aria-hidden="true">
                            <UserRound size={24} strokeWidth={1.6} />
                        </div>

                        <div className="perfil-identidad__datos">
                            <h2
                                id="perfil-nombre-usuario"
                                className="texto-titulo-elegante perfil-identidad__nombre"
                            >
                                {usuario.nombre}
                            </h2>
                            <p className="perfil-identidad__email">{usuario.email}</p>
                        </div>

                        <span className="perfil-badge">
                            <ShieldCheck size={14} aria-hidden="true" />
                            {etiquetaRol}
                        </span>
                    </div>

                    <nav
                        className="perfil-nav"
                        aria-label={
                            esAdmin ? "Accesos de administración" : "Accesos de cuenta"
                        }
                    >
                        <ul className="perfil-lista">
                            {accesos.map(({ to, icono: Icono, titulo, detalle }) => (
                                <li key={to} className="perfil-lista__item">
                                    <Link to={to} className="perfil-fila-link">
                                        <span className="perfil-fila-link__icono" aria-hidden="true">
                                            <Icono size={20} strokeWidth={1.75} />
                                        </span>

                                        <span className="perfil-fila-link__texto">
                                            <span className="perfil-fila-link__titulo">
                                                {titulo}
                                            </span>
                                            <span className="perfil-fila-link__detalle">
                                                {detalle}
                                            </span>
                                        </span>

                                        <ChevronRight
                                            size={18}
                                            className="perfil-fila-link__flecha"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="perfil-pie">
                        <button
                            type="button"
                            className="texto-titulo-cta btn-marca-secundario rounded-0 perfil-btn-logout"
                            onClick={manejarLogout}
                        >
                            <LogOut size={16} aria-hidden="true" />
                            Cerrar sesión
                        </button>
                    </div>
                </article>
            </div>
        </section>
    );
}

export default Perfil;
