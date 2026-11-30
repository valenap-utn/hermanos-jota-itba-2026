import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";

import {eliminarToken, guardarToken, obtenerToken} from "../utils/authStorage";
import {ROLES} from "../constants/roles";

import {obtenerUsuarioAutenticado} from "../services/authService";
import {
    registrarManejadorSesionExpirada,
    registrarProveedorToken
} from "../services/apiClient";

export const CODIGOS_ERROR_SESION = Object.freeze({
    RECUPERACION: "RECUPERACION",
    PERSISTENCIA: "PERSISTENCIA",
    ELIMINACION: "ELIMINACION"
});

const AuthContext = createContext(null);

export function AuthProvider({children}) {
    const [sesion, setSesion] = useState(null);
    const [cargandoSesion, setCargandoSesion] = useState(true);
    const [errorSesion, setErrorSesion] = useState(null);
    const [sesionExpirada, setSesionExpirada] = useState(false);

    const versionSesion = useRef(0);
    const sesionRef = useRef(null);

    const actualizarSesion = useCallback((nuevaSesion) => {
        sesionRef.current = nuevaSesion;
        setSesion(nuevaSesion);
    }, []);

    const invalidarRestauracion = useCallback(() => {
        versionSesion.current++;
    }, []);

    const usuario = sesion?.usuario ?? null;
    const token = sesion?.token ?? null;

    const isAuthenticated =
        usuario !== null && token !== null;

    const esAdmin =
        isAuthenticated && usuario?.rol === ROLES.ADMIN;

    const limpiarSesionExpirada = useCallback(() => {
        setSesionExpirada(false);
    }, []);

    const restaurarSesion = useCallback(async () => {
        const version = ++versionSesion.current;

        setCargandoSesion(true);
        setErrorSesion(null);
        setSesionExpirada(false);

        const tokenGuardado = obtenerToken();

        if (!tokenGuardado) {
            actualizarSesion(null);
            setCargandoSesion(false);
            return;
        }

        try {
            const usuarioAutenticado =
                await obtenerUsuarioAutenticado(tokenGuardado);

            if (version !== versionSesion.current) return;

            actualizarSesion({
                usuario: usuarioAutenticado,
                token: tokenGuardado
            });
        } catch (error) {
            if (version !== versionSesion.current) return;

            actualizarSesion(null);

            if (error.status === 401) {
                const eliminado = eliminarToken();

                if (!eliminado) {
                    setErrorSesion({
                        codigo: CODIGOS_ERROR_SESION.ELIMINACION,
                        mensaje: "No se pudo eliminar el token almacenado."
                    });
                }
            } else {
                setErrorSesion({
                    codigo: CODIGOS_ERROR_SESION.RECUPERACION,
                    mensaje: "Comprobá tu conexión e intentá nuevamente."
                });
            }
        } finally {
            if (version === versionSesion.current) {
                setCargandoSesion(false);
            }
        }
    }, [actualizarSesion]);

    useEffect(() => {
        restaurarSesion();

        return invalidarRestauracion;
    }, [restaurarSesion, invalidarRestauracion]);

    const iniciarSesion = useCallback((usuarioAutenticado, tokenJWT) => {
        versionSesion.current++;

        setCargandoSesion(false);
        setErrorSesion(null);
        setSesionExpirada(false);

        if (!usuarioAutenticado || !tokenJWT) {
            actualizarSesion(null);

            if (!eliminarToken()) {
                setErrorSesion({
                    codigo: CODIGOS_ERROR_SESION.ELIMINACION,
                    mensaje: "No se pudo eliminar el token almacenado."
                });
            }

            return;
        }

        const guardado = guardarToken(tokenJWT);

        actualizarSesion({
            usuario: usuarioAutenticado,
            token: tokenJWT
        });

        if (!guardado) {
            setErrorSesion({
                codigo: CODIGOS_ERROR_SESION.PERSISTENCIA,
                mensaje: "Tu sesión está activa, pero no se pudo " +
                    "guardar en el navegador."
            });
        }
    }, [actualizarSesion]);

    const cerrarSesion = useCallback(() => {
        versionSesion.current++;

        const eliminado = eliminarToken();

        actualizarSesion(null);
        setCargandoSesion(false);
        setSesionExpirada(false);

        setErrorSesion(
            eliminado
                ? null
                : {
                    codigo: CODIGOS_ERROR_SESION.ELIMINACION,
                    mensaje: "No se pudo eliminar la sesión " +
                        "almacenada en el navegador."
                }
        );

        return eliminado;
    }, [actualizarSesion]);

    const manejarSesionExpirada = useCallback(({token: tokenRechazado} = {}) => {
        const tokenActual = sesionRef.current?.token ?? null;
        const tokenAlmacenado = obtenerToken();

        if (!tokenActual) {
            if (tokenRechazado && tokenAlmacenado === tokenRechazado) {
                eliminarToken();
            }
            return;
        }

        if (tokenRechazado && tokenActual !== tokenRechazado) {
            return;
        }

        versionSesion.current++;
        actualizarSesion(null);
        setCargandoSesion(false);

        const eliminado = eliminarToken();

        setErrorSesion(
            eliminado
                ? null
                : {
                    codigo: CODIGOS_ERROR_SESION.ELIMINACION,
                    mensaje: "No se pudo eliminar la sesión " +
                        "almacenada en el navegador."
                }
        );

        setSesionExpirada(true);
    }, [actualizarSesion]);

    useEffect(() => {
        registrarProveedorToken(() => sesionRef.current?.token ?? null);
        registrarManejadorSesionExpirada(manejarSesionExpirada);

        return () => {
            registrarProveedorToken(null);
            registrarManejadorSesionExpirada(null);
        };
    }, [manejarSesionExpirada]);

    const value = useMemo(() => ({
        usuario,
        token,
        isAuthenticated,
        esAdmin,
        cargandoSesion,
        errorSesion,
        sesionExpirada,
        iniciarSesion,
        cerrarSesion,
        restaurarSesion,
        limpiarSesionExpirada
    }), [
        usuario,
        token,
        isAuthenticated,
        esAdmin,
        cargandoSesion,
        errorSesion,
        sesionExpirada,
        iniciarSesion,
        cerrarSesion,
        restaurarSesion,
        limpiarSesionExpirada
    ]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth debe ser utilizado dentro de un AuthProvider"
        );
    }

    return context;
}
