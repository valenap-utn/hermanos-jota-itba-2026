import { API_URL } from "../config/api";
import { obtenerToken } from "../utils/authStorage";

const RUTAS_PUBLICAS_AUTH = new Set(["/auth/login", "/auth/register"]);
const RUTAS_SIN_MANEJO_401 = new Set(["/auth/login", "/auth/register", "/auth/me"]);

let proveedorToken = null;
let manejadorSesionExpirada = null;

export function registrarProveedorToken(proveedor) {
  proveedorToken = typeof proveedor === "function" ? proveedor : null;
}

export function registrarManejadorSesionExpirada(manejador) {
  manejadorSesionExpirada = typeof manejador === "function" ? manejador : null;
}

function normalizarRuta(path) {
  return String(path || "").split(/[?#]/)[0];
}

function normalizarHeaders(headers) {
  if (!headers) return {};

  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return Object.fromEntries(headers.entries());
  }

  return { ...headers };
}

function buscarClaveHeader(headers, nombre) {
  const objetivo = nombre.toLowerCase();
  return Object.keys(headers).find((clave) => clave.toLowerCase() === objetivo);
}

function extraerTokenBearer(valor) {
  if (typeof valor !== "string") return null;
  const coincidencia = valor.match(/^Bearer\s+(\S+)$/i);
  return coincidencia ? coincidencia[1] : null;
}

function obtenerTokenActivo() {
  const tokenMemoria = proveedorToken?.();
  return tokenMemoria || obtenerToken();
}

export async function apiFetch(
  path,
  { body, headers, omitirAuth = false, omitirManejo401 = false, ...opts } = {}
) {
  const esJson = body?.constructor === Object; // excluye FormData, string, array y null
  const rutaLimpia = normalizarRuta(path);
  const headersFinales = normalizarHeaders(headers);

  if (esJson && !buscarClaveHeader(headersFinales, "content-type")) {
    headersFinales["Content-Type"] = "application/json";
  }

  const claveAuth = buscarClaveHeader(headersFinales, "authorization");
  let tokenEnviado = claveAuth ? extraerTokenBearer(headersFinales[claveAuth]) : null;

  if (!omitirAuth && !claveAuth && !RUTAS_PUBLICAS_AUTH.has(rutaLimpia)) {
    const token = obtenerTokenActivo();

    if (token) {
      headersFinales.Authorization = `Bearer ${token}`;
      tokenEnviado = token;
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...opts,
    headers: headersFinales,
    body: esJson ? JSON.stringify(body) : body,
  });

  const payload =
    response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    let sesionExpirada = false;

    if (
      response.status === 401 &&
      tokenEnviado &&
      !omitirManejo401 &&
      !RUTAS_SIN_MANEJO_401.has(rutaLimpia)
    ) {
      sesionExpirada = true;
      manejadorSesionExpirada?.({
        token: tokenEnviado,
        status: response.status,
        message: payload?.message || "Tu sesión expiró.",
        path: rutaLimpia,
      });
    }

    throw Object.assign(new Error(payload?.message || "Error de red"), {
      status: response.status,
      ...(sesionExpirada && { sesionExpirada: true }),
    });
  }

  if (payload === null && response.status !== 204) {
    throw new Error("Respuesta inválida del servidor");
  }

  return payload; // envelope completo: { status, data, meta? }
}
