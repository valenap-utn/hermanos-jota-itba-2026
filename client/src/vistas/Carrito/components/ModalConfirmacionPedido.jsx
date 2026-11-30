import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import {
    formatearEstado,
    formatearFecha,
    formatearMoneda
} from "../../../utils/pedidoFormatters";
import "../../../components/StatusModal/StatusModal.styles.css";

function ModalConfirmacionPedido({ show, pedido, onClose }) {
    const { esAdmin } = useAuth();
    const modalRef = useRef(null);
    const closeButtonRef = useRef(null);

    useEffect(() => {
        if (!show || !pedido) {
            return;
        }

        closeButtonRef.current?.focus();

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose();
                return;
            }

            if (event.key !== "Tab") {
                return;
            }

            const focusableElements = modalRef.current?.querySelectorAll(
                'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
            );

            if (!focusableElements?.length) {
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            if (event.shiftKey && document.activeElement === firstElement) {
                event.preventDefault();
                lastElement.focus();
            } else if (!event.shiftKey && document.activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [show, pedido, onClose]);

    if (!show || !pedido) {
        return null;
    }

    const items = Array.isArray(pedido.items) ? pedido.items : [];
    const fechaFormateada = formatearFecha(pedido.createdAt);

    return (
        <>
            <div
                ref={modalRef}
                className="modal fade show d-block"
                tabIndex="-1"
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-confirmacion-pedido-titulo"
                aria-describedby="modal-confirmacion-pedido-descripcion"
                onClick={(event) => {
                    if (event.target === modalRef.current) {
                        onClose();
                    }
                }}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content modal-marca rounded-0">
                        <button
                            ref={closeButtonRef}
                            type="button"
                            className="btn-close status-modal__close"
                            aria-label="Cerrar"
                            onClick={onClose}
                        />

                        <div className="modal-body pedido-confirmacion__body">
                            <div className="pedido-confirmacion__header">
                                <CircleCheck
                                    className="status-modal__icon pedido-confirmacion__icon"
                                    aria-hidden="true"
                                />

                                <h2
                                    id="modal-confirmacion-pedido-titulo"
                                    className="texto-titulo-elegante status-modal__title"
                                >
                                    ¡Pedido confirmado!
                                </h2>

                                <p
                                    id="modal-confirmacion-pedido-descripcion"
                                    className="texto-principal pedido-confirmacion__subtitulo"
                                >
                                    Registramos tu compra correctamente. A continuación tenés el resumen de tu pedido.
                                </p>
                            </div>

                            <dl className="pedido-confirmacion__meta">
                                {pedido._id && (
                                    <div className="pedido-confirmacion__meta-item">
                                        <dt>N.º de pedido</dt>
                                        <dd className="pedido-confirmacion__codigo">{pedido._id}</dd>
                                    </div>
                                )}

                                <div className="pedido-confirmacion__meta-item">
                                    <dt>Estado</dt>
                                    <dd>{formatearEstado(pedido.estado)}</dd>
                                </div>

                                {fechaFormateada && (
                                    <div className="pedido-confirmacion__meta-item">
                                        <dt>Fecha</dt>
                                        <dd>{fechaFormateada}</dd>
                                    </div>
                                )}
                            </dl>

                            {items.length > 0 && (
                                <div className="pedido-confirmacion__tabla-wrapper">
                                    <table className="carrito-resumen-tabla pedido-confirmacion__tabla">
                                        <thead>
                                            <tr className="carrito-resumen-encabezado">
                                                <th scope="col">Producto</th>
                                                <th scope="col">Cantidad</th>
                                                <th scope="col">Precio unitario</th>
                                                <th scope="col">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {items.map((item, indice) => (
                                                <tr
                                                    key={`${item.producto || item.nombre}-${indice}`}
                                                    className="carrito-resumen-fila"
                                                >
                                                    <th scope="row" className="carrito-resumen-producto">
                                                        {item.nombre}
                                                    </th>
                                                    <td>{item.cantidad}</td>
                                                    <td>{formatearMoneda(item.precio)}</td>
                                                    <td className="carrito-resumen-subtotal">
                                                        {formatearMoneda(item.subtotal)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className="carrito-resumen-total pedido-confirmacion__total">
                                <span>Total del pedido</span>
                                <strong>{formatearMoneda(pedido.total)}</strong>
                            </div>

                            <div className="pedido-confirmacion__acciones">
                                {!esAdmin && (
                                    <Link
                                        to="/mis-pedidos"
                                        className="texto-titulo-cta btn-marca-secundario rounded-0 status-modal__action text-decoration-none"
                                        onClick={onClose}
                                    >
                                        Ver mis pedidos
                                    </Link>
                                )}

                                <button
                                    type="button"
                                    className="texto-titulo-cta btn-marca-primario rounded-0 status-modal__action"
                                    onClick={onClose}
                                >
                                    Continuar explorando
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="modal-backdrop fade show" onClick={onClose} />
        </>
    );
}

export default ModalConfirmacionPedido;
