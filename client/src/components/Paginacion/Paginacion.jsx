import { ChevronLeft, ChevronRight } from "lucide-react";
import "./Paginacion.styles.css";

function Paginacion({
    paginaActual,
    totalPaginas,
    onCambiarPagina,
    ariaLabel = "Paginación",
    className = ""
}) {
    if (!totalPaginas || totalPaginas <= 1) {
        return null;
    }

    return (
        <nav
            className={`paginacion mt-5${className ? ` ${className}` : ""}`}
            aria-label={ariaLabel}
        >
            <ul className="paginacion__lista">
                <li>
                    <button
                        type="button"
                        className="paginacion__boton"
                        onClick={() => onCambiarPagina(paginaActual - 1)}
                        disabled={paginaActual <= 1}
                        aria-label="Ir a la página anterior"
                    >
                        <ChevronLeft size={20} aria-hidden="true" />
                    </button>
                </li>

                {Array.from({ length: totalPaginas }, (_, index) => {
                    const numeroPagina = index + 1;
                    const esActual = paginaActual === numeroPagina;

                    return (
                        <li key={numeroPagina}>
                            <button
                                type="button"
                                className={`paginacion__boton${
                                    esActual ? " paginacion__boton--activo" : ""
                                }`}
                                onClick={() => onCambiarPagina(numeroPagina)}
                                aria-label={`Ir a la página ${numeroPagina}`}
                                aria-current={esActual ? "page" : undefined}
                            >
                                {numeroPagina}
                            </button>
                        </li>
                    );
                })}

                <li>
                    <button
                        type="button"
                        className="paginacion__boton"
                        onClick={() => onCambiarPagina(paginaActual + 1)}
                        disabled={paginaActual >= totalPaginas}
                        aria-label="Ir a la página siguiente"
                    >
                        <ChevronRight size={20} aria-hidden="true" />
                    </button>
                </li>
            </ul>
        </nav>
    );
}

export default Paginacion;
