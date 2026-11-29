import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ClipboardList, Search, UserRound } from "lucide-react";
import { obtenerTodosLosPedidos } from "../../services/pedidosService";
import ErrorState from "../../components/ErrorState/ErrorState";
import Paginacion from "../../components/Paginacion/Paginacion";
import {
    contarUnidadesPedido,
    formatearEstado,
    formatearFecha,
    formatearMoneda,
    obtenerClaseEstado
} from "../../utils/pedidoFormatters";
import "../MisPedidos/MisPedidos.styles.css";

const PEDIDOS_POR_PAGINA = 6;

const ESTADOS_FILTRO = [
    { valor: "todos", etiqueta: "Todos los estados" },
    { valor: "confirmado", etiqueta: "Confirmado" },
    { valor: "pendiente", etiqueta: "Pendiente" },
    { valor: "enviado", etiqueta: "Enviado" },
    { valor: "entregado", etiqueta: "Entregado" },
    { valor: "cancelado", etiqueta: "Cancelado" }
];

function AdminPedidos() {
    const [searchParams, setSearchParams] = useSearchParams();
    const estadoParam = searchParams.get("estado") || "todos";
    const busquedaParam = searchParams.get("busqueda") || "";
    const paginaParam = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

    const [pedidos, setPedidos] = useState([]);
    const [totalPaginas, setTotalPaginas] = useState(1);
    const [totalPedidos, setTotalPedidos] = useState(0);
    const [montoTotal, setMontoTotal] = useState(0);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [recarga, setRecarga] = useState(0);
    const [inputBusqueda, setInputBusqueda] = useState(busquedaParam);

    useEffect(() => {
        setInputBusqueda(busquedaParam);
    }, [busquedaParam]);

    useEffect(() => {
        if (inputBusqueda.trim() === busquedaParam) return;

        const timer = setTimeout(() => {
            const nuevosParams = new URLSearchParams(searchParams);
            const trimmed = inputBusqueda.trim();
            if (trimmed) {
                nuevosParams.set("busqueda", trimmed);
            } else {
                nuevosParams.delete("busqueda");
            }
            nuevosParams.delete("page");
            setSearchParams(nuevosParams, { replace: true });
        }, 350);

        return () => clearTimeout(timer);
    }, [inputBusqueda, busquedaParam, searchParams, setSearchParams]);

    useEffect(() => {
        let activo = true;

        async function cargarPedidos() {
            try {
                setCargando(true);
                setError("");

                const res = await obtenerTodosLosPedidos({
                    page: paginaParam,
                    limit: PEDIDOS_POR_PAGINA,
                    estado: estadoParam,
                    busqueda: busquedaParam
                });

                const lista = Array.isArray(res) ? res : res?.pedidos || [];
                const meta = res?.meta;
                const sumaLista = lista.reduce(
                    (acumulado, pedido) => acumulado + (Number(pedido.total) || 0),
                    0
                );

                if (activo) {
                    setPedidos(lista);
                    setTotalPaginas(meta?.totalPages || 1);
                    setTotalPedidos(meta?.total ?? lista.length);
                    setMontoTotal(meta?.montoTotal ?? sumaLista);
                }
            } catch (err) {
                if (!activo || err?.sesionExpirada) {
                    return;
                }

                setError(
                    err?.message ||
                    "No pudimos cargar los pedidos registrados. Intentá nuevamente."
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
    }, [estadoParam, busquedaParam, paginaParam, recarga]);

    const handleCambiarEstado = (nuevoEstado) => {
        const nuevosParams = new URLSearchParams(searchParams);
        if (nuevoEstado && nuevoEstado !== "todos") {
            nuevosParams.set("estado", nuevoEstado);
        } else {
            nuevosParams.delete("estado");
        }
        nuevosParams.delete("page");
        setSearchParams(nuevosParams);
    };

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

    const hayFiltrosActivos = Boolean(busquedaParam) || estadoParam !== "todos";

    return (
        <section className="pedidos-pagina container">
            <div className="pedidos-contenedor">
                <header className="pedidos-encabezado">
                    <div>
                        <p className="texto-secundario-leyenda pedidos-eyebrow">
                            Panel de administración
                        </p>
                        <h1 className="texto-titulo-elegante pedidos-titulo">
                            Pedidos de clientes
                        </h1>
                        <p className="texto-principal pedidos-subtitulo">
                            Seguimiento de todas las órdenes registradas en Mueblería Hermanos Jota.
                        </p>
                    </div>
                </header>

                <div className="admin-pedidos-filtros row g-3 align-items-center mb-4">
                    <div className="col-12 col-md-7 col-lg-8">
                        <div className="input-group">
                            <span className="input-group-text border-end-0">
                                <Search size={18} aria-hidden="true" />
                            </span>
                            <input
                                type="search"
                                className="form-control border-start-0"
                                placeholder="Buscar por cliente, email o n.º de pedido..."
                                aria-label="Buscar pedidos por cliente, email o n.º de pedido"
                                value={inputBusqueda}
                                onChange={(event) => setInputBusqueda(event.target.value)}
                            />
                        </div>
                    </div>

                    <div className="col-12 col-md-5 col-lg-4">
                        <select
                            className="form-select"
                            aria-label="Filtrar por estado"
                            value={estadoParam}
                            onChange={(event) => handleCambiarEstado(event.target.value)}
                        >
                            {ESTADOS_FILTRO.map(({ valor, etiqueta }) => (
                                <option key={valor} value={valor}>
                                    {etiqueta}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="visually-hidden" aria-live="polite" aria-atomic="true">
                    {!cargando && !error && `Se encontraron ${totalPedidos} pedidos`}
                </div>

                {cargando ? (
                    <div className="pedidos-estado-centrado" role="status" aria-live="polite">
                        <div className="spinner-border" aria-hidden="true" />
                        <p className="texto-principal mt-3 mb-0">
                            Cargando pedidos registrados...
                        </p>
                    </div>
                ) : error ? (
                    <div className="pedidos-estado-centrado">
                        <ErrorState
                            titulo="No pudimos cargar los pedidos"
                            mensaje={error}
                            textoBoton="Reintentar"
                            onAccion={() => setRecarga((n) => n + 1)}
                        />
                    </div>
                ) : pedidos.length === 0 ? (
                    <div className="pedidos-vacio">
                        <ClipboardList
                            size={56}
                            strokeWidth={1.3}
                            className="pedidos-vacio__icono"
                            aria-hidden="true"
                        />
                        <h2 className="texto-titulo-elegante pedidos-vacio__titulo">
                            {hayFiltrosActivos
                                ? "No se encontraron pedidos"
                                : "Aún no hay pedidos registrados"}
                        </h2>
                        <p className="texto-principal pedidos-vacio__texto mb-0">
                            {hayFiltrosActivos
                                ? "Intentá cambiar los términos de búsqueda o el filtro de estado."
                                : "Cuando los clientes confirmen sus compras, van a aparecer automáticamente en este listado."}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="admin-pedidos-metricas">
                            <div className="admin-pedidos-metrica">
                                <span className="texto-secundario-leyenda admin-pedidos-metrica__label">
                                    Pedidos encontrados
                                </span>
                                <strong className="admin-pedidos-metrica__valor">
                                    {totalPedidos}
                                </strong>
                            </div>

                            <div className="admin-pedidos-metrica">
                                <span className="texto-secundario-leyenda admin-pedidos-metrica__label">
                                    Total acumulado
                                </span>
                                <strong className="admin-pedidos-metrica__valor">
                                    {formatearMoneda(montoTotal)}
                                </strong>
                            </div>
                        </div>

                        <div className="pedidos-lista" aria-label="Listado global de pedidos">
                            {pedidos.map((pedido) => {
                                const items = Array.isArray(pedido.items)
                                    ? pedido.items
                                    : [];
                                const totalUnidades = contarUnidadesPedido(items);
                                const fechaFormateada = formatearFecha(pedido.createdAt);
                                const cliente =
                                    pedido.usuario && typeof pedido.usuario === "object"
                                        ? pedido.usuario
                                        : null;

                                return (
                                    <article
                                        key={pedido._id}
                                        className="pedido-card"
                                        aria-labelledby={`admin-pedido-${pedido._id}`}
                                    >
                                        <div className="pedido-card__header">
                                            <div>
                                                <h2
                                                    id={`admin-pedido-${pedido._id}`}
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

                                        {cliente && (
                                            <div className="pedido-card__cliente">
                                                <span className="pedido-card__cliente-nombre">
                                                    <UserRound size={15} aria-hidden="true" />
                                                    {cliente.nombre}
                                                </span>
                                                {cliente.email && (
                                                    <span className="pedido-card__cliente-email">
                                                        {cliente.email}
                                                    </span>
                                                )}
                                            </div>
                                        )}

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
                                                    {totalUnidades === 1
                                                        ? "unidad"
                                                        : "unidades"}
                                                </span>
                                                <strong className="pedido-card__total">
                                                    {formatearMoneda(pedido.total)}
                                                </strong>
                                            </div>

                                            <Link
                                                to={`/mis-pedidos/${pedido._id}`}
                                                state={{ volverA: "/admin/pedidos" }}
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
                            ariaLabel="Paginación de pedidos de clientes"
                        />
                    </>
                )}
            </div>
        </section>
    );
}

export default AdminPedidos;
