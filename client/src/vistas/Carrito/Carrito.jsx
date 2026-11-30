import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import "./Carrito.styles.css";
import CarritoVacio from "./components/CarritoVacio";
import CarritoItem from "./components/CarritoItem";
import CarritoResumen from "./components/CarritoResumen";
import ModalEliminarProducto from "./components/ModalEliminarProducto";
import ModalConfirmacionPedido from "./components/ModalConfirmacionPedido";
import ErrorState from "../../components/ErrorState/ErrorState";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { crearPedido } from "../../services/pedidosService";

function Carrito() {
    const navigate = useNavigate();
    const {
        carrito,
        totalGeneral,
        actualizarCantidad,
        eliminarDelCarrito,
        vaciarCarrito,
        cargando,
        error,
        reintentarSincronizacion,
        refrescarCatalogo
    } = useCart();
    const { isAuthenticated, cargandoSesion } = useAuth();
    const { mostrarToast } = useToast();

    const [productoPendienteEliminar, setProductoPendienteEliminar] = useState(null);
    const [procesandoCompra, setProcesandoCompra] = useState(false);
    const [errorCompra, setErrorCompra] = useState(null);
    const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
    const [mensajeStatus, setMensajeStatus] = useState("");
    const exploreButtonRef = useRef(null);
    const enviandoPedidoRef = useRef(false);
    const montadoRef = useRef(true);

    useEffect(() => {
        montadoRef.current = true;
        return () => {
            montadoRef.current = false;
        };
    }, []);

    const anunciar = useCallback((mensaje) => {
        setMensajeStatus("");
        requestAnimationFrame(() => {
            if (montadoRef.current) {
                setMensajeStatus(mensaje);
            }
        });
    }, []);

    const handleActualizarCantidad = (id, nuevaCantidad) => {
        if (procesandoCompra) return;

        const item = carrito.find((i) => i.id === id);
        setErrorCompra(null);
        actualizarCantidad(id, nuevaCantidad);
        if (item) {
            anunciar(`Cantidad de ${item.nombre} actualizada a ${nuevaCantidad}`);
        }
    };

    const handleSolicitarEliminar = (item) => {
        if (procesandoCompra) return;
        setProductoPendienteEliminar(item);
    };

    const handleConfirmarEliminar = () => {
        if (!productoPendienteEliminar) return;

        const productoEliminado = productoPendienteEliminar;
        setErrorCompra(null);
        eliminarDelCarrito(productoEliminado.id);
        setProductoPendienteEliminar(null);
        anunciar(`${productoEliminado.nombre} fue eliminado del carrito`);
    };

    const handleCancelarEliminar = () => {
        setProductoPendienteEliminar(null);
    };

    const handleFinalizarCompra = async () => {
        if (
            enviandoPedidoRef.current ||
            procesandoCompra ||
            cargandoSesion ||
            carrito.length === 0
        ) {
            return;
        }

        if (!isAuthenticated) {
            mostrarToast("Iniciá sesión para finalizar tu compra.", "info");
            navigate("/login", { state: { from: "/carrito" } });
            return;
        }

        enviandoPedidoRef.current = true;
        setProcesandoCompra(true);
        setErrorCompra(null);

        try {
            const pedidoCreado = await crearPedido(carrito);

            vaciarCarrito();
            refrescarCatalogo();

            if (montadoRef.current) {
                setPedidoConfirmado(pedidoCreado);
                anunciar("¡Pedido confirmado con éxito! Tu carrito ha sido vaciado.");
            }
        } catch (err) {
            if (err?.status === 401 || err?.sesionExpirada) {
                if (!err?.sesionExpirada) {
                    mostrarToast("Iniciá sesión para finalizar tu compra.", "info");
                }
                if (montadoRef.current) {
                    navigate("/login", { state: { from: "/carrito" } });
                }
                return;
            }

            if (err?.status === 400 || err?.status === 404 || err?.status === 409) {
                refrescarCatalogo();
            }

            const mensajeError =
                err?.message || "No pudimos procesar tu compra. Intentá nuevamente.";

            if (montadoRef.current) {
                setErrorCompra(mensajeError);
                anunciar(mensajeError);
            }
        } finally {
            enviandoPedidoRef.current = false;
            if (montadoRef.current) {
                setProcesandoCompra(false);
            }
        }
    };

    const handleCerrarModalCompra = useCallback(() => {
        setPedidoConfirmado(null);
        setTimeout(() => {
            exploreButtonRef.current?.focus();
        }, 50);
    }, []);

    return (
        <section className="carrito-main">
            <div
                id="carrito-status"
                className="visually-hidden"
                aria-live="polite"
                aria-atomic="true"
            >
                {mensajeStatus}
            </div>

            <div id="carrito-container" className="container min-vh-50">
                {cargando ? (
                    <div className="text-center my-5 py-5" role="status" aria-live="polite">
                        <div className="spinner-border text-primary" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
                        <p className="texto-principal mt-3">Sincronizando carrito...</p>
                    </div>
                ) : error ? (
                    <div className="py-5">
                        <ErrorState
                            icono={AlertCircle}
                            titulo="No pudimos sincronizar tu carrito"
                            mensaje={error}
                            textoBoton="Reintentar"
                            onAccion={reintentarSincronizacion}
                        />
                    </div>
                ) : carrito.length === 0 ? (
                    <CarritoVacio exploreRef={exploreButtonRef} />
                ) : (
                    <div className="carrito-section" aria-labelledby="carrito-titulo">
                        <h1 id="carrito-titulo" className="carrito-titulo">
                            Tu carrito
                        </h1>

                        <div className="row g-4 align-items-start carrito-layout">
                            <div className="col-12 col-xl-8">
                                <ul className="list-unstyled m-0">
                                    {carrito.map((item) => (
                                        <CarritoItem
                                            key={item.id}
                                            item={item}
                                            deshabilitado={procesandoCompra}
                                            onActualizarCantidad={handleActualizarCantidad}
                                            onSolicitarEliminar={handleSolicitarEliminar}
                                        />
                                    ))}
                                </ul>
                            </div>

                            <div className="col-12 col-xl-4">
                                <CarritoResumen
                                    carrito={carrito}
                                    totalGeneral={totalGeneral}
                                    onFinalizarCompra={handleFinalizarCompra}
                                    procesandoCompra={procesandoCompra}
                                    deshabilitado={cargandoSesion}
                                    errorCompra={errorCompra}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <ModalEliminarProducto
                show={Boolean(productoPendienteEliminar)}
                producto={productoPendienteEliminar}
                onConfirmar={handleConfirmarEliminar}
                onCancelar={handleCancelarEliminar}
            />

            <ModalConfirmacionPedido
                show={Boolean(pedidoConfirmado)}
                pedido={pedidoConfirmado}
                onClose={handleCerrarModalCompra}
            />
        </section>
    );
}

export default Carrito;
