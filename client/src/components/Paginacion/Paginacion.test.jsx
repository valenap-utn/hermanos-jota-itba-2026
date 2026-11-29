import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import Paginacion from "./Paginacion";

describe("Paginacion", () => {
    test("no renderiza nada cuando totalPaginas es menor o igual a 1", () => {
        const { container } = render(
            <Paginacion
                paginaActual={1}
                totalPaginas={1}
                onCambiarPagina={jest.fn()}
            />
        );

        expect(container).toBeEmptyDOMElement();
    });

    test("marca la página actual, deshabilita límites y notifica cambios de página", () => {
        const onCambiarPagina = jest.fn();

        render(
            <Paginacion
                paginaActual={1}
                totalPaginas={3}
                onCambiarPagina={onCambiarPagina}
                ariaLabel="Paginación de pedidos"
            />
        );

        expect(screen.getByRole("navigation", { name: "Paginación de pedidos" }))
            .toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Ir a la página anterior" }))
            .toBeDisabled();
        expect(screen.getByRole("button", { name: "Ir a la página 1" }))
            .toHaveAttribute("aria-current", "page");

        userEvent.click(screen.getByRole("button", { name: "Ir a la página 2" }));
        expect(onCambiarPagina).toHaveBeenCalledWith(2);

        userEvent.click(screen.getByRole("button", { name: "Ir a la página siguiente" }));
        expect(onCambiarPagina).toHaveBeenCalledWith(2);
    });
});
