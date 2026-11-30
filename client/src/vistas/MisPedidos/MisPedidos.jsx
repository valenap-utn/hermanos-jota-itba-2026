import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Package, ShoppingBag } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { obtenerMisPedidos } from "../../services/pedidosService";
import ErrorState from "../../components/ErrorState/ErrorState";
import Paginacion from "../../components/Paginacion/Paginacion";
import {
    contarUnidadesPedido,
    formatearEstado,
    formatearFecha,
    formatearMoneda,
    obtenerClaseEstado
} from "../../utils/pedidoFormatters";
import "./MisPedidos.styles.css";

const PEDIDOS_POR_PAGINA = 6;

function MisPedidos() {
    const { usuario, esAdmin } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const paginaParam = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

    const [pedidos, setPedidos] = useState([]);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [totalPedidos, setTotalPedidos] = useState(0);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [recarga, setRecarga] = useState(0);

    useEffect(() => {
        if (esAdmin) {
            return undefined;
        }

        let activo = true;

        async function cargarPedidos() {
            try {
                setCargando(true);
                setError("");

                const res = await obtenerMisPedidos({
                    page: paginaParam,
                    limit: PEDIDOS_POR_PAGINA
                });

                const lista = Array.isArray(res) ? res : res?.pedidos || [];
                const meta = res?.meta;

                if (activo) {
                    setPedidos(lista);
                    setTotalPaginas(meta?.totalPages || 1);
                    setTotalPedidos(meta?.total ?? lista.length);
                }
            } catch (err) {
                if (!activo || err?.sesionExpirada) {
                    return;
                }

                setError(
                    err?.message ||
                    "No pudimos cargar tu historial de pedidos. Intentá nuevamente."
                );
            } finally {
                if (activo) {
                    setCargando(false);
                }
            }
        }

        cargarPedidos();

        return () => {
            activo = false;
        };
    }, [esAdmin, paginaParam, recarga]);

    const handleCambiarPagina = (nuevaPagina) => {
        const nuevosParams = new URLSearchParams(searchParams);
        if (nuevaPagina > 1) {
            nuevosParams.set("page", String(nuevaPagina));
        } else {
            nuevosParams.delete("page");
        }
        setSearchParams(nuevosParams);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    if (esAdmin) {
        return <Navigate to="/admin/pedidos" replace />;
    }

    return (
        <section className="pedidos-pagina container">
            <div className="pedidos-contenedor">
                <header className="pedidos-encabezado">
                    <div>
                        <h1 className="texto-titulo-elegante pedidos-titulo">
                            Mis pedidos
                        </h1>
                        {usuario && (
                            <p className="texto-principal pedidos-subtitulo">
                                Compras registradas para <strong>{usuario.nombre}</strong> ({usuario.email}).
                            </p>
                        )}
                    </div>
                </header>

                <div className="visually-hidden" aria-live="polite" aria-atomic="true">
                    {!cargando && !error && `Se encontraron ${totalPedidos} pedidos`}
                </div>

                {cargando ? (
                    <div className="pedidos-estado-centrado" role="status" aria-live="polite">
                        <div className="spinner-border" aria-hidden="true" />
                        <p className="texto-principal mt-3 mb-0">
                            Cargando tu historial de pedidos...
                        </p>
                    </div>
                ) : error ? (
                    <div className="pedidos-estado-centrado">
                        <ErrorState
                            titulo="No pudimos cargar tus pedidos"
                            mensaje={error}
                            textoBoton="Reintentar"
                            onAccion={() => setRecarga((n) => n + 1)}
                        />
                    </div>
                ) : pedidos.length === 0 ? (
                    <div className="pedidos-vacio">
                        <Package
                            size={56}
                            strokeWidth={1.3}
                            className="pedidos-vacio__icono"
                            aria-hidden="true"
                        />
                        <h2 className="texto-titulo-elegante pedidos-vacio__titulo">
                            Todavía no realizaste pedidos
                        </h2>
                        <p className="texto-principal pedidos-vacio__texto">
                            Cuando confirmes una compra desde el carrito, vas a poder consultar acá todo tu historial y el detalle de cada orden.
                        </p>
                        <Link
                            to="/productos"
                            className="texto-titulo-cta btn-marca-primario rounded-0 pedidos-btn-accion"
                        >
                            <ShoppingBag size={16} aria-hidden="true" />
                            Explorar catálogo
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="pedidos-lista" aria-label="Listado de pedidos propios">
                            {pedidos.map((pedido) => {
                                const items = Array.isArray(pedido.items) ? pedido.items : [];
                                const totalUnidades = contarUnidadesPedido(items);
                                const fechaFormateada = formatearFecha(pedido.createdAt);

                                return (
                                    <article
                                        key={pedido._id}
                                        className="pedido-card"
                                        aria-labelledby={`pedido-titulo-${pedido._id}`}
                                    >
                                        <div className="pedido-card__header">
                                            <div>
                                                <h2
                                                    id={`pedido-titulo-${pedido._id}`}
                                                    className="pedido-card__codigo"
                                                >
                                                    Pedido #{pedido._id}
                                                </h2>
                                                {fechaFormateada && (
                                                    <p className="texto-secundario-leyenda pedido-card__fecha">
                                                        {fechaFormateada}
                                                    </p>
                                                )}
                                            </div>

                                            <span
                                                className={`pedido-estado ${obtenerClaseEstado(pedido.estado)}`}
                                            >
                                                {formatearEstado(pedido.estado)}
                                            </span>
                                        </div>

                                        {items.length > 0 && (
                                            <ul className="pedido-card__items">
                                                {items.map((item, indice) => (
                                                    <li
                                                        key={`${item.producto || item.nombre}-${indice}`}
                                                        className="pedido-card__item"
                                                    >
                                                        <span className="pedido-card__item-nombre">
                                                            {item.cantidad} × {item.nombre}
                                                        </span>
                                                        <span className="pedido-card__item-subtotal">
                                                            {formatearMoneda(item.subtotal)}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <div className="pedido-card__footer">
                                            <div className="pedido-card__resumen">
                                                <span className="texto-secundario-leyenda pedido-card__unidades">
                                                    {totalUnidades}{" "}
                                                    {totalUnidades === 1 ? "unidad" : "unidades"}
                                                </span>
                                                <strong className="pedido-card__total">
                                                    {formatearMoneda(pedido.total)}
                                                </strong>
                                            </div>

                                            <Link
                                                to={`/mis-pedidos/${pedido._id}`}
                                                state={{ volverA: "/mis-pedidos" }}
                                                className="texto-titulo-cta pedido-card__link"
                                            >
                                                Ver detalle
                                                <ArrowRight size={15} aria-hidden="true" />
                                            </Link>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        <Paginacion
                            paginaActual={paginaParam}
                            totalPaginas={totalPaginas}
                            onCambiarPagina={handleCambiarPagina}
                            ariaLabel="Paginación de mis pedidos"
                        />
                    </>
                )}
            </div>
        </section>
    );
}

export default MisPedidos;
