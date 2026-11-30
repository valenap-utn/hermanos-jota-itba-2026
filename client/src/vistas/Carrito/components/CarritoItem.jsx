import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import { PLACEHOLDER_IMAGEN, manejarErrorImagen } from "../../../config/imagenes";

function CarritoItem({
    item,
    onActualizarCantidad,
    onSolicitarEliminar,
    itemRef,
    deshabilitado = false
}) {
    const precioUnitario = item.precio > 0
        ? `$${item.precio.toLocaleString("es-AR")}`
        : "Precio a confirmar";

    const superaStock = item.stock !== undefined && item.cantidad > item.stock;
    const maxAlcanzado = item.stock !== undefined && item.cantidad >= item.stock;

    return (
        <li className="carrito-item" ref={itemRef}>
            <Link
                to={`/productos/${item.id}`}
                className="carrito-item-imagen-link"
                aria-label={`Ver ${item.nombre}`}
            >
                <img
                    src={item.imagen || PLACEHOLDER_IMAGEN}
                    alt={item.nombre}
                    className="carrito-item-img"
                    onError={manejarErrorImagen}
                />
            </Link>

            <div className="carrito-item-info">
                <h2 className="carrito-item-nombre">
                    <Link to={`/productos/${item.id}`}>
                        {item.nombre}
                    </Link>
                </h2>

                <p className="carrito-item-precio">
                    {precioUnitario}
                </p>
                {superaStock ? (
                    <p className="carrito-item-stock-alerta small mb-0">
                        {item.stock === 0
                            ? "Sin stock disponible"
                            : `Stock insuficiente (disponible: ${item.stock})`}
                    </p>
                ) : item.stock !== undefined && item.stock <= 5 && (
                    <p className="text-muted small mb-0">
                        {item.stock === 0 ? "Sin stock disponible" : `Stock disponible: ${item.stock}`}
                    </p>
                )}
            </div>

            <div className="carrito-item-actions">
                <div
                    className="carrito-cantidad"
                    role="group"
                    aria-label={`Cantidad de ${item.nombre}`}
                >
                    <button
                        type="button"
                        className="btn-cantidad"
                        disabled={deshabilitado || item.cantidad <= 1}
                        onClick={() => onActualizarCantidad(item.id, item.cantidad - 1)}
                        aria-label={`Disminuir cantidad de ${item.nombre}`}
                    >
                        <Minus size={14} aria-hidden="true" />
                    </button>

                    <span className="carrito-cantidad-valor">
                        {item.cantidad}
                    </span>

                    <button
                        type="button"
                        className="btn-cantidad"
                        disabled={deshabilitado || maxAlcanzado}
                        onClick={() => onActualizarCantidad(item.id, item.cantidad + 1)}
                        aria-label={`Aumentar cantidad de ${item.nombre}`}
                    >
                        <Plus size={14} aria-hidden="true" />
                    </button>
                </div>

                <button
                    type="button"
                    className="btn-eliminar-carrito"
                    disabled={deshabilitado}
                    onClick={() => onSolicitarEliminar(item)}
                    aria-label={`Eliminar ${item.nombre} del carrito`}
                >
                    <Trash2 size={18} aria-hidden="true" />
                </button>
            </div>
        </li>
    );
}

export default CarritoItem;
