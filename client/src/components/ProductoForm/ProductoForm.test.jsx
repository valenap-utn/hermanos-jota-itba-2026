import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductoForm from "./ProductoForm";
import { obtenerCategorias } from "../../services/categoriasService";
import { useToast } from "../../context/ToastContext";

jest.mock("../../services/categoriasService", () => ({
    obtenerCategorias: jest.fn(),
    crearCategoria: jest.fn(),
}));

jest.mock("../../services/productosService", () => ({
    subirImagenProducto: jest.fn(),
}));

jest.mock("../../context/ToastContext", () => ({
    useToast: jest.fn(),
}));

describe("ProductoForm - accesibilidad WCAG 2.2 y estados", () => {
    const mostrarToastMock = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        useToast.mockReturnValue({ mostrarToast: mostrarToastMock });
        obtenerCategorias.mockResolvedValue([
            { _id: "1", nombre: "Mesas" },
            { _id: "2", nombre: "Sillas" },
        ]);
    });

    test("muestra leyenda de obligatoriedad, marca campos opcionales y vincula ayudas/errores al enviar vacío", async () => {
        const onSubmit = jest.fn();
        render(<ProductoForm modo="crear" onSubmit={onSubmit} />);

        await waitFor(() =>
            expect(screen.getByRole("option", { name: "Mesas" })).toBeInTheDocument()
        );

        expect(screen.getByText(/los campos marcados con/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/medidas/i)).toBeInTheDocument();
        expect(screen.getByText("Medidas").parentElement || screen.getByText("Medidas")).toHaveTextContent("(opcional)");
        expect(screen.getByText("Materiales").parentElement || screen.getByText("Materiales")).toHaveTextContent("(opcional)");

        const inputNombre = screen.getByLabelText(/nombre del producto/i);
        const inputDescripcion = screen.getByLabelText(/descripción/i);
        expect(inputDescripcion).toHaveAttribute("aria-describedby", "ayuda-descripcion");

        // Escribe nombre válido pero deja el resto vacío para comprobar que conserva los datos ingresados
        fireEvent.change(inputNombre, { target: { value: "Mesa Patagónica" } });
        fireEvent.click(screen.getByRole("button", { name: /crear producto/i }));

        await waitFor(() => {
            expect(inputDescripcion).toHaveAttribute("aria-invalid", "true");
        });

        expect(inputNombre).toHaveValue("Mesa Patagónica");
        expect(inputDescripcion).toHaveAttribute(
            "aria-describedby",
            "ayuda-descripcion error-descripcion"
        );
        expect(inputDescripcion).toHaveAttribute("aria-errormessage", "error-descripcion");

        const botonImagen = screen.getByRole("button", { name: /imagen del producto/i });
        expect(botonImagen).toHaveAttribute("id", "imagen");
        expect(botonImagen).toHaveTextContent(/seleccionar imagen/i);
        expect(botonImagen).toHaveAttribute("aria-describedby", "imagen-ayuda error-imagen");
        expect(document.getElementById("error-imagen")).toHaveAttribute("role", "alert");

        // El input file oculto no debe generar una doble parada de Tab
        const fileInput = document.querySelector('input[type="file"]');
        expect(fileInput).toHaveAttribute("tabindex", "-1");
        expect(fileInput).toHaveAttribute("aria-hidden", "true");

        expect(onSubmit).not.toHaveBeenCalled();
    });

    test("permite reintentar la carga de categorías si falla inicialmente", async () => {
        obtenerCategorias
            .mockRejectedValueOnce(new Error("Fallo de red"))
            .mockResolvedValueOnce([{ _id: "1", nombre: "Mesas" }]);

        render(<ProductoForm modo="crear" onSubmit={jest.fn()} />);

        const alerta = await screen.findByText(/no se pudieron cargar las categorías/i);
        expect(alerta).toHaveAttribute("id", "error-categorias");

        const selectCategoria = screen.getByLabelText(/categoría/i);
        expect(selectCategoria).toBeDisabled();
        expect(selectCategoria).toHaveAttribute("aria-describedby", "error-categorias");
        expect(screen.getByRole("button", { name: /crear producto/i })).toBeDisabled();

        fireEvent.click(screen.getByRole("button", { name: /reintentar/i }));

        await waitFor(() =>
            expect(screen.getByRole("option", { name: "Mesas" })).toBeInTheDocument()
        );
        expect(selectCategoria).not.toBeDisabled();
    });

    test("muestra las categorías capitalizadas y ordenadas alfabéticamente preservando el valor original", async () => {
        obtenerCategorias.mockResolvedValueOnce([
            { _id: "1", nombre: "sillas" },
            { _id: "2", nombre: "almacenamiento" },
            { _id: "3", nombre: "mesas" },
        ]);

        render(<ProductoForm modo="crear" onSubmit={jest.fn()} />);

        await waitFor(() =>
            expect(screen.getByRole("option", { name: "Almacenamiento" })).toBeInTheDocument()
        );

        const selectCategoria = screen.getByLabelText(/categoría/i);
        const opciones = Array.from(selectCategoria.querySelectorAll("option"))
            .map((opt) => ({ value: opt.value, label: opt.textContent }));

        expect(opciones.slice(1, 4)).toEqual([
            { value: "almacenamiento", label: "Almacenamiento" },
            { value: "mesas", label: "Mesas" },
            { value: "sillas", label: "Sillas" },
        ]);
    });

    test("en modo editar aclara que se conserva la imagen actual y permite guardar sin reingresarla", async () => {
        const onSubmit = jest.fn().mockResolvedValue(undefined);

        render(
            <ProductoForm
                modo="editar"
                initialValues={{
                    nombre: "Mesa Recoleta",
                    descripcion: "Mesa artesanal de madera de petiribí",
                    precio: 95000,
                    stock: 4,
                    categoria: "Mesas",
                    imagenUrl: "/assets/img/mesa.webp",
                }}
                onSubmit={onSubmit}
            />
        );

        const botonGuardar = screen.getByRole("button", { name: /guardar producto/i });
        await waitFor(() => expect(botonGuardar).not.toBeDisabled());

        expect(
            screen.getByText(/se conserva la imagen actual salvo que cambies la url o subas un archivo nuevo/i)
        ).toBeInTheDocument();

        const inputUrl = screen.getByLabelText(/url o ruta de imagen/i);
        expect(inputUrl).toHaveAttribute("aria-describedby", "ayuda-imagen-editar");

        fireEvent.click(botonGuardar);

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    nombre: "Mesa Recoleta",
                    imagenUrl: "/assets/img/mesa.webp",
                    stock: 4,
                })
            );
        });
    });

    test("durante el envío marca aria-busy, deshabilita controles y bloquea doble envío", async () => {
        let resolverEnvio;
        const onSubmit = jest.fn(
            () =>
                new Promise((resolve) => {
                    resolverEnvio = resolve;
                })
        );

        const { container } = render(
            <ProductoForm
                modo="editar"
                initialValues={{
                    nombre: "Mesa Recoleta",
                    descripcion: "Mesa artesanal de madera de petiribí",
                    precio: 95000,
                    stock: 4,
                    categoria: "Mesas",
                    imagenUrl: "/assets/img/mesa.webp",
                }}
                onSubmit={onSubmit}
            />
        );

        const form = container.querySelector("form");
        const botonGuardar = screen.getByRole("button", { name: /guardar producto/i });
        await waitFor(() => expect(botonGuardar).not.toBeDisabled());

        fireEvent.click(botonGuardar);

        await waitFor(() => {
            expect(form).toHaveAttribute("aria-busy", "true");
        });

        expect(botonGuardar).toBeDisabled();
        expect(screen.getByRole("status")).toHaveTextContent(/guardando producto/i);

        // Intento de doble envío mientras está en curso
        fireEvent.submit(form);
        expect(onSubmit).toHaveBeenCalledTimes(1);

        resolverEnvio();
        await waitFor(() => {
            expect(form).toHaveAttribute("aria-busy", "false");
        });
    });
});
