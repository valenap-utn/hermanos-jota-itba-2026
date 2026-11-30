import {
    apiFetch,
    registrarManejadorSesionExpirada,
    registrarProveedorToken
} from "./apiClient";
import {AUTH_TOKEN_KEY} from "../utils/authStorage";

const tokenAlmacenado = "token-storage-123";
const tokenMemoria = "token-memoria-456";

function crearRespuesta({ok = true, status = 200, payload = {status: "success", data: {}}}) {
    return {
        ok,
        status,
        json: jest.fn().mockResolvedValue(payload)
    };
}

describe("apiClient", () => {
    const fetchOriginal = global.fetch;

    beforeEach(() => {
        localStorage.clear();
        registrarProveedorToken(null);
        registrarManejadorSesionExpirada(null);
        global.fetch = jest.fn();
    });

    afterEach(() => {
        registrarProveedorToken(null);
        registrarManejadorSesionExpirada(null);
        localStorage.clear();
        jest.restoreAllMocks();
        global.fetch = fetchOriginal;
    });

    describe("Inyección de Bearer token", () => {
        test("adjunta Authorization Bearer automáticamente desde authStorage en requests JSON", async () => {
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
            global.fetch.mockResolvedValueOnce(crearRespuesta({payload: {status: "success", data: {ok: true}}}));

            await apiFetch("/productos", {
                method: "POST",
                body: {nombre: "Mesa"}
            });

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers).toEqual({
                "Content-Type": "application/json",
                Authorization: `Bearer ${tokenAlmacenado}`
            });
        });

        test("adjunta Authorization Bearer en FormData sin establecer Content-Type", async () => {
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
            global.fetch.mockResolvedValueOnce(crearRespuesta({}));

            const formData = new FormData();
            formData.append("nombre", "Silla");

            await apiFetch("/uploads/productos", {
                method: "POST",
                body: formData
            });

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers).toEqual({
                Authorization: `Bearer ${tokenAlmacenado}`
            });
            expect(opciones.headers["Content-Type"]).toBeUndefined();
            expect(opciones.body).toBe(formData);
        });

        test("prioriza el proveedor de token en memoria cuando localStorage no tiene el token", async () => {
            registrarProveedorToken(() => tokenMemoria);
            global.fetch.mockResolvedValueOnce(crearRespuesta({}));

            await apiFetch("/productos", {method: "DELETE"});

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers.Authorization).toBe(`Bearer ${tokenMemoria}`);
        });

        test("no adjunta Authorization cuando no existe token disponible", async () => {
            global.fetch.mockResolvedValueOnce(crearRespuesta({}));

            await apiFetch("/productos");

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers.Authorization).toBeUndefined();
        });

        test("respeta un header Authorization explícito del caller", async () => {
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
            global.fetch.mockResolvedValueOnce(crearRespuesta({}));

            await apiFetch("/auth/me", {
                method: "GET",
                headers: {Authorization: "Bearer token-explicito"}
            });

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers.Authorization).toBe("Bearer token-explicito");
        });

        test.each(["/auth/login", "/auth/register"])(
            "no adjunta Authorization en ruta pública %s aunque exista token guardado",
            async (ruta) => {
                localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
                global.fetch.mockResolvedValueOnce(crearRespuesta({}));

                await apiFetch(ruta, {method: "POST", body: {email: "a@b.com"}});

                const [, opciones] = global.fetch.mock.calls[0];
                expect(opciones.headers.Authorization).toBeUndefined();
            }
        );

        test("permite omitir la autenticación explícitamente mediante omitirAuth", async () => {
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
            global.fetch.mockResolvedValueOnce(crearRespuesta({}));

            await apiFetch("/productos", {omitirAuth: true});

            const [, opciones] = global.fetch.mock.calls[0];
            expect(opciones.headers.Authorization).toBeUndefined();
        });
    });

    describe("Manejo de 401 y errores HTTP", () => {
        test("notifica sesión expirada y marca el error cuando una request autenticada recibe 401", async () => {
            const onSesionExpirada = jest.fn();
            registrarManejadorSesionExpirada(onSesionExpirada);
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);

            global.fetch.mockResolvedValueOnce(
                crearRespuesta({
                    ok: false,
                    status: 401,
                    payload: {message: "Token expirado."}
                })
            );

            await expect(apiFetch("/productos/123", {method: "DELETE"})).rejects.toMatchObject({
                message: "Token expirado.",
                status: 401,
                sesionExpirada: true
            });

            expect(onSesionExpirada).toHaveBeenCalledTimes(1);
            expect(onSesionExpirada).toHaveBeenCalledWith({
                token: tokenAlmacenado,
                status: 401,
                message: "Token expirado.",
                path: "/productos/123"
            });
        });

        test("no notifica sesión expirada en 401 de /auth/login por credenciales inválidas", async () => {
            const onSesionExpirada = jest.fn();
            registrarManejadorSesionExpirada(onSesionExpirada);
            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);

            global.fetch.mockResolvedValueOnce(
                crearRespuesta({
                    ok: false,
                    status: 401,
                    payload: {message: "Credenciales inválidas"}
                })
            );

            await expect(
                apiFetch("/auth/login", {method: "POST", body: {email: "a@b.com"}})
            ).rejects.toMatchObject({
                message: "Credenciales inválidas",
                status: 401
            });

            expect(onSesionExpirada).not.toHaveBeenCalled();
        });

        test("no notifica sesión expirada en 401 de /auth/me (lo gestiona AuthContext)", async () => {
            const onSesionExpirada = jest.fn();
            registrarManejadorSesionExpirada(onSesionExpirada);

            global.fetch.mockResolvedValueOnce(
                crearRespuesta({
                    ok: false,
                    status: 401,
                    payload: {message: "Token inválido."}
                })
            );

            await expect(
                apiFetch("/auth/me", {
                    method: "GET",
                    headers: {Authorization: `Bearer ${tokenAlmacenado}`}
                })
            ).rejects.toMatchObject({status: 401});

            expect(onSesionExpirada).not.toHaveBeenCalled();
        });

        test("no notifica sesión expirada cuando no se envió token o cuando el error es 403", async () => {
            const onSesionExpirada = jest.fn();
            registrarManejadorSesionExpirada(onSesionExpirada);

            global.fetch.mockResolvedValueOnce(
                crearRespuesta({
                    ok: false,
                    status: 401,
                    payload: {message: "Token requerido."}
                })
            );

            await expect(apiFetch("/productos/123", {method: "DELETE"})).rejects.toMatchObject({
                status: 401
            });

            localStorage.setItem(AUTH_TOKEN_KEY, tokenAlmacenado);
            global.fetch.mockResolvedValueOnce(
                crearRespuesta({
                    ok: false,
                    status: 403,
                    payload: {message: "Permisos insuficientes."}
                })
            );

            await expect(apiFetch("/productos/123", {method: "DELETE"})).rejects.toMatchObject({
                status: 403
            });

            expect(onSesionExpirada).not.toHaveBeenCalled();
        });

        test("retorna null para respuestas 204 sin contenido", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                status: 204,
                json: jest.fn()
            });

            const resultado = await apiFetch("/productos/123", {method: "DELETE"});
            expect(resultado).toBeNull();
        });
    });
});
