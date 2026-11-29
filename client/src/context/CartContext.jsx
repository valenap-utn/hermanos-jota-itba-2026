import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {obtenerProductos} from "../services/productosService";

export const CARRITO_STORAGE_KEY = "hermanosJotaCarrito";

const CartContext = createContext(null);

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function esIdValido(id) {
    return typeof id === "string" && OBJECT_ID_REGEX.test(id);
}

function cargarReferenciasLocales() {
    try {
        const raw = localStorage.getItem(CARRITO_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter(
                (item) =>
                    item &&
                    esIdValido(item.id) &&
                    Number.isInteger(item.cantidad) &&
                    item.cantidad > 0
            )
            .map(({id, cantidad}) => ({
                id,
                cantidad
            }));
    } catch {
        return [];
    }
}

function guardarReferenciasLocales(referencias) {
    try {
        const dataMinima = referencias
            .filter(
                ({id, cantidad}) =>
                    esIdValido(id) &&
                    Number.isInteger(cantidad) &&
                    cantidad > 0
            )
            .map(({id, cantidad}) => ({
                id,
                cantidad
            }));
        localStorage.setItem(CARRITO_STORAGE_KEY, JSON.stringify(dataMinima));
    } catch {
        // Ignora fallos de storage
    }
}

export function CartProvider({children}) {
    const [referencias, setReferencias] = useState(() => cargarReferenciasLocales());
    const [catalogo, setCatalogo] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);
    const cambiosDuranteCargaRef = useRef(new Map());
    const versionSincronizacionRef = useRef(0);
    const montadoRef = useRef(true);

    const cargarCatalogo = useCallback(async ({silencioso = false} = {}) => {
        const version = ++versionSincronizacionRef.current;
        cambiosDuranteCargaRef.current = new Map();

        if (!silencioso) {
            setCargando(true);
            setError(null);
        }

        try {
            const res = await obtenerProductos();
            const items = Array.isArray(res) ? res : res?.productos || [];

            if (!montadoRef.current || version !== versionSincronizacionRef.current) {
                return false;
            }

            const productos = new Map(items.map((p) => [p._id, p]));
            cambiosDuranteCargaRef.current?.forEach((producto, id) => {
                if (producto === null) productos.delete(id);
                else productos.set(id, producto);
            });
            setCatalogo([...productos.values()]);
            return true;
        } catch {
            if (
                !silencioso &&
                montadoRef.current &&
                version === versionSincronizacionRef.current
            ) {
                setError("No se pudo sincronizar el catálogo de productos.");
            }
            return false;
        } finally {
            if (montadoRef.current && version === versionSincronizacionRef.current) {
                cambiosDuranteCargaRef.current = null;
                if (!silencioso) {
                    setCargando(false);
                }
            }
        }
    }, []);

    useEffect(() => {
        montadoRef.current = true;
        cargarCatalogo({silencioso: false});

        return () => {
            montadoRef.current = false;
            versionSincronizacionRef.current += 1;
        };
    }, [cargarCatalogo]);

    useEffect(() => {
        guardarReferenciasLocales(referencias);
    }, [referencias]);

    useEffect(() => {
        if (cargando || error) return;

        const idsDisponibles = new Set(
            catalogo.map((producto) => producto._id)
        );

        setReferencias((prev) => {
            const referenciasValidas = prev.filter((ref) =>
                idsDisponibles.has(ref.id)
            );

            return referenciasValidas.length === prev.length
                ? prev
                : referenciasValidas;
        });
    }, [catalogo, cargando, error]);

    const carrito = useMemo(() => {
        if (catalogo.length === 0) return [];

        return referencias
            .map((ref) => {
                const productoReal = catalogo.find((p) => p._id === ref.id);

                if (!productoReal) return null;

                return {
                    id: productoReal._id,
                    nombre: productoReal.nombre,
                    precio: productoReal.precio,
                    imagen: productoReal.imagenUrl,
                    categoria: productoReal.categoria,
                    stock: productoReal.stock,
                    cantidad: ref.cantidad
                };
            })
            .filter(Boolean);
    }, [referencias, catalogo]);

    const cartCount = useMemo(() => {
        return referencias.reduce((acc, item) => acc + item.cantidad, 0);
    }, [referencias]);

    const totalGeneral = useMemo(() => {
        return carrito.reduce((acc, item) => acc + (item.precio || 0) * item.cantidad, 0);
    }, [carrito]);

    const reintentarSincronizacion = useCallback(() => {
        cargarCatalogo({silencioso: false});
    }, [cargarCatalogo]);

    const refrescarCatalogo = useCallback(() => {
        return cargarCatalogo({silencioso: true});
    }, [cargarCatalogo]);

    const agregarAlCarrito = useCallback((productoOId, cantidad = 1) => {
        const esProducto = productoOId !== null && typeof productoOId === "object";
        const id = esProducto ? productoOId._id : productoOId;

        if (!esIdValido(id) || !Number.isInteger(cantidad) || cantidad <= 0) return;

        if (esProducto && productoOId.nombre && productoOId.precio !== undefined) {
            setCatalogo((prev) => {
                if (prev.some((p) => p._id === id)) return prev;
                return [...prev, productoOId];
            });
        }

        setReferencias((prev) => {
            const index = prev.findIndex((item) => item.id === id);
            const prodCatalogo = catalogo.find((p) => p._id === id);
            const stockDisponible = (esProducto && productoOId.stock !== undefined) ? productoOId.stock : (prodCatalogo?.stock ?? 0);
            if (stockDisponible <= 0) return prev;

            if (index !== -1) {
                return prev.map((item, idx) =>
                    idx === index
                        ? {id: item.id, cantidad: Math.min(stockDisponible, item.cantidad + cantidad)}
                        : item
                );
            }

            return [...prev, {id, cantidad: Math.min(stockDisponible, cantidad)}];
        });
    }, [catalogo]);

    const actualizarCantidad = useCallback((id, nuevaCantidad) => {
        if (!esIdValido(id) || !Number.isInteger(nuevaCantidad)) return;

        if (nuevaCantidad <= 0) {
            setReferencias((prev) => prev.filter((item) => item.id !== id));
            return;
        }

        const prodCatalogo = catalogo.find((p) => p._id === id);
        const cantidadAjustada = prodCatalogo && prodCatalogo.stock !== undefined
            ? Math.min(prodCatalogo.stock, nuevaCantidad)
            : nuevaCantidad;

        if (cantidadAjustada <= 0) {
            setReferencias((prev) => prev.filter((item) => item.id !== id));
            return;
        }

        setReferencias((prev) =>
            prev.map((item) =>
                item.id === id
                    ? {id: item.id, cantidad: cantidadAjustada}
                    : item
            )
        );
    }, [catalogo]);

    const eliminarDelCarrito = useCallback((id) => {
        if (!esIdValido(id)) return;

        setReferencias((prev) =>
            prev.filter((item) => item.id !== id)
        );
    }, []);

    const vaciarCarrito = useCallback(() => {
        setReferencias([]);
    }, []);

    const sincronizarProducto = useCallback((productoOId, {eliminado = false} = {}) => {
        const producto = productoOId !== null && typeof productoOId === "object"
            ? productoOId
            : null;
        const id = producto ? producto._id : productoOId;
        if (!esIdValido(id) || (!eliminado && !producto)) return;

        cambiosDuranteCargaRef.current?.set(id, eliminado ? null : producto);
        if (eliminado) {
            setCatalogo((prev) => prev.filter((p) => p._id !== id));
            setReferencias((prev) => prev.filter((ref) => ref.id !== id));
            return;
        }

        setCatalogo((prev) => prev.some((p) => p._id === id)
            ? prev.map((p) => p._id === id ? producto : p)
            : [...prev, producto]);
    }, []);

    const value = useMemo(() => ({
        carrito,
        referencias,
        cartCount,
        totalGeneral,
        cargando,
        error,
        reintentarSincronizacion,
        refrescarCatalogo,
        agregarAlCarrito,
        actualizarCantidad,
        eliminarDelCarrito,
        vaciarCarrito,
        sincronizarProducto
    }), [
        carrito,
        referencias,
        cartCount,
        totalGeneral,
        cargando,
        error,
        reintentarSincronizacion,
        refrescarCatalogo,
        agregarAlCarrito,
        actualizarCantidad,
        eliminarDelCarrito,
        vaciarCarrito,
        sincronizarProducto
    ]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error("useCart debe ser utilizado dentro de un CartProvider");
    }
    return context;
}
