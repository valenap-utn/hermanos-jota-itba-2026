import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { obtenerPedidoPorId } from "../../services/pedidosService";
import ErrorState from "../../components/ErrorState/ErrorState";
import { PLACEHOLDER_IMAGEN, manejarErrorImagen } from "../../config/imagenes";
import {
    contarUnidadesPedido,
    formatearEstado,
    formatearFecha,
    formatearMoneda,
    obtenerClaseEstado
} from "../../utils/pedidoFormatters";
import "./MisPedidos.styles.css";

const RUTAS_RETORNO_PERMITIDAS = new Set(["/mis-pedidos", "/admin/pedidos"]);

function DetallePedido() {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { esAdmin } = useAuth();

    const rutaPorDefecto = esAdmin ? "/admin/pedidos" : "/mis-pedidos";
    const rutaVolver = RUTAS_RETORNO_PERMITIDAS.has(location.state?.volverA)
        ? location.state.volverA
        : rutaPorDefecto;

    const etiquetaVolver = rutaVolver === "/admin/pedidos"
        ? "Volver a pedidos de clientes"
        : "Volver a mis pedidos";

    const [pedido, setPedido] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [errorCarga, setErrorCarga] = useState(null);
    const [recarga, setRecarga] = useState(0);

    useEffect(() => {
        let activo = true;

        async function cargarPedido() {
            try {
                setCargando(true);
                setErrorCarga(null);

                const data = await obtenerPedidoPorId(id);

                if (activo) {
                    setPedido(data);
                }
            } catch (err) {
                if (!activo || err?.sesionExpirada) {
                    return;
                }

                setErrorCarga({
                    status: err?.status,
                    mensaje: err?.message
                });
            } finally {
                if (activo) {
                    setCargando(false);
                }
            }
        }

        cargarPedido();

        return () => {
            activo = false;
        };
    }, [id, recarga]);

    if (cargando) {
        return (
            <section className="pedidos-pagina container">
                <div className="pedidos-estado-centrado" role="status" aria-live="polite">
                    <div className="spinner-border" aria-hidden="true" />
                    <p className="texto-principal mt-3 mb-0">
                        Cargando detalle del pedido...
                    </p>
                </div>
            </section>
        );
    }

    if (errorCarga) {
        if (errorCarga.status === 403) {
            return (
                <section className="pedidos-pagina container">
                    <div className="pedidos-estado-centrado">
                        <ErrorState
                            codigo={403}
                            icono={ShieldAlert}
                            titulo="Acceso restringido"
                            mensaje={
                                errorCarga.mensaje ||
                                "No tenés permisos para visualizar este pedido."
                            }
                            textoBoton="Ir a mis pedidos"
                            onAccion={() => navigate("/mis-pedidos")}
                            textoSecundario="Volver al catálogo"
                            onAccionSecundaria={() => navigate("/productos")}
                        />
                    </div>
                </section>
            );
        }

        const esNoEncontrado =
            errorCarga.status === 400 || errorCarga.status === 404;

        return (
            <section className="pedidos-pagina container">
                <div className="pedidos-estado-centrado">
                    <ErrorState
                        titulo={
                            esNoEncontrado
                                ? "Pedido no encontrado"
                                : "No pudimos cargar el pedido"
                        }
                        mensaje={
                            esNoEncontrado
                                ? "El pedido que buscás no existe o el identificador no es válido."
                                : errorCarga.mensaje ||
                                  "Ocurrió un error al consultar el pedido. Intentá nuevamente."
                        }
                        textoBoton={esNoEncontrado ? etiquetaVolver : "Reintentar"}
                        onAccion={
                            esNoEncontrado
                                ? () => navigate(rutaVolver)
                                : () => setRecarga((n) => n + 1)
                        }
                        textoSecundario={!esNoEncontrado ? etiquetaVolver : undefined}
                        onAccionSecundaria={
                            !esNoEncontrado ? () => navigate(rutaVolver) : undefined
                        }
                    />
                </div>
            </section>
        );
    }

    if (!pedido) {
        return null;
    }

    const items = Array.isArray(pedido.items) ? pedido.items : [];
    const totalUnidades = contarUnidadesPedido(items);
    const fechaFormateada = formatearFecha(pedido.createdAt);
    const clientePopulado =
        pedido.usuario && typeof pedido.usuario === "object"
            ? pedido.usuario
            : null;

    return (
        <section className="pedidos-pagina container">
            <div className="pedidos-contenedor">
                <Link to={rutaVolver} className="texto-titulo-cta pedido-volver">
                    <ArrowLeft size={16} aria-hidden="true" />
                    {etiquetaVolver}
                </Link>

                <article className="pedido-detalle-card">
                    <header className="pedidos-encabezado">
                        <div>
                            <p className="texto-secundario-leyenda pedidos-eyebrow">
                                Comprobante de compra
                            </p>
                            <h1 className="texto-titulo-elegante pedidos-titulo">
                                Detalle del pedido
                            </h1>
                        </div>

                        <span
                            className={`pedido-estado ${obtenerClaseEstado(pedido.estado)}`}
                        >
                            {formatearEstado(pedido.estado)}
                        </span>
                    </header>

                    <dl className="pedido-detalle__meta">
                        <div className="pedido-detalle__meta-item">
                            <dt>N.º de pedido</dt>
                            <dd className="pedido-card__codigo">{pedido._id}</dd>
                        </div>

                        {fechaFormateada && (
                            <div className="pedido-detalle__meta-item">
                                <dt>Fecha</dt>
                                <dd>{fechaFormateada}</dd>
                            </div>
                        )}

                        <div className="pedido-detalle__meta-item">
                            <dt>Unidades</dt>
                            <dd>
                                {totalUnidades}{" "}
                                {totalUnidades === 1 ? "unidad" : "unidades"}
                            </dd>
                        </div>

                        {clientePopulado && (
                            <div className="pedido-detalle__meta-item">
                                <dt>Cliente</dt>
                                <dd>
                                    {clientePopulado.nombre}
                                    {clientePopulado.email
                                        ? ` (${clientePopulado.email})`
                                        : ""}
                                </dd>
                            </div>
                        )}
                    </dl>

                    <h2 className="texto-titulo-elegante fs-5 texto-marca-primario mb-3">
                        Productos incluidos
                    </h2>

                    <div className="pedido-detalle__items">
                        {items.map((item, indice) => {
                            const productoPopulado =
                                item.producto && typeof item.producto === "object"
                                    ? item.producto
                                    : null;
                            const productoId =
                                productoPopulado?._id ||
                                (typeof item.producto === "string"
                                    ? item.producto
                                    : null);
                            const imagenSrc =
                                productoPopulado?.imagenUrl || PLACEHOLDER_IMAGEN;

                            return (
                                <div
                                    key={`${productoId || item.nombre}-${indice}`}
                                    className="pedido-detalle__item"
                                >
                                    <img
                                        src={imagenSrc}
                                        alt={item.nombre}
                                        className="pedido-detalle__item-img"
                                        onError={manejarErrorImagen}
                                    />

                                    <div className="pedido-detalle__item-info">
                                        <h3 className="pedido-detalle__item-nombre">
                                            {productoPopulado?._id ? (
                                                <Link to={`/productos/${productoPopulado._id}`}>
                                                    {item.nombre}
                                                </Link>
                                            ) : (
                                                item.nombre
                                            )}
                                        </h3>

                                        <p className="pedido-detalle__item-meta">
                                            Cantidad: {item.cantidad} · Precio unitario:{" "}
                                            {formatearMoneda(item.precio)}
                                        </p>
                                    </div>

                                    <span className="pedido-detalle__item-subtotal">
                                        {formatearMoneda(item.subtotal)}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="pedido-detalle__total">
                        <span>Total del pedido</span>
                        <strong>{formatearMoneda(pedido.total)}</strong>
                    </div>
                </article>
            </div>
        </section>
    );
}

export default DetallePedido;
