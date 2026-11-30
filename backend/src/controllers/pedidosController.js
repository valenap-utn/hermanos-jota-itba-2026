const createError = require('http-errors');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { User, ROL } = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const crearRegexInsensible = require('../utils/crearRegexInsensible');
const redondearMoneda = require('../utils/redondearMoneda');
const successResponse = require('../utils/successResponse');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const HEX_PARCIAL_REGEX = /^[0-9a-fA-F]{4,24}$/;
const MAX_ITEMS_POR_PEDIDO = 50;
const LIMITE_DEFAULT_PEDIDOS = 6;
const LIMITE_MAX_PEDIDOS = 50;

const obtenerParametrosPaginacion = (query = {}) => {
  const { page, limit, size } = query;
  const rawLimit = limit !== undefined ? limit : size;

  if (page === undefined && rawLimit === undefined) {
    return null;
  }

  const numPage = Math.max(1, parseInt(page, 10) || 1);
  const numLimit = Math.min(
    LIMITE_MAX_PEDIDOS,
    Math.max(1, parseInt(rawLimit, 10) || LIMITE_DEFAULT_PEDIDOS)
  );

  return { numPage, numLimit };
};

const obtenerUsuarioIdValido = (req) => {
  const usuarioId = req.usuario?._id;
  if (!usuarioId || !OBJECT_ID_REGEX.test(String(usuarioId))) {
    throw createError.Unauthorized('Usuario no autenticado.');
  }

  return String(usuarioId);
};

const revertirStock = async (decrementos, contexto) => {
  if (decrementos.length === 0) {
    return;
  }

  try {
    const resultados = await Promise.allSettled(
      decrementos.map(({ producto, cantidad }) =>
        Product.updateOne({ _id: producto._id }, { $inc: { stock: cantidad } })
      )
    );

    const fallos = resultados
      .map((resultado, indice) => ({ resultado, item: decrementos[indice] }))
      .filter(({ resultado }) => resultado.status === 'rejected')
      .map(({ resultado, item }) => ({
        productoId: String(item.producto._id),
        cantidad: item.cantidad,
        error: resultado.reason?.message || String(resultado.reason)
      }));

    if (fallos.length > 0) {
      console.error('[CRITICAL][PEDIDOS_ROLLBACK] Falló la reversión de stock:', {
        contexto,
        fallos
      });
    }
  } catch (rollbackError) {
    console.error('[CRITICAL][PEDIDOS_ROLLBACK] Error inesperado al revertir stock:', {
      contexto,
      decrementos: decrementos.map(({ producto, cantidad }) => ({
        productoId: String(producto._id),
        cantidad
      })),
      error: rollbackError?.message || String(rollbackError)
    });
  }
};

// Registra un nuevo pedido autenticado, validando stock y calculando precios en el servidor
const crearPedido = asyncHandler(async (req, res) => {
  const usuarioId = obtenerUsuarioIdValido(req);

  const rawItems = Array.isArray(req.body)
    ? req.body
    : req.body?.items || req.body?.carrito;

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw createError.BadRequest('El pedido debe incluir una lista no vacía de items.');
  }

  if (rawItems.length > MAX_ITEMS_POR_PEDIDO) {
    throw createError.BadRequest(
      `El pedido no puede superar los ${MAX_ITEMS_POR_PEDIDO} ítems.`
    );
  }

  // Normalizar y validar estructura inicial de cada item
  const itemsNormalizados = [];
  for (const item of rawItems) {
    const prodId = item?.producto || item?.id || item?.productoId;
    const cantidad = Number(item?.cantidad);

    if (!prodId || !OBJECT_ID_REGEX.test(String(prodId))) {
      throw createError.BadRequest(`Identificador de producto inválido: ${prodId}`);
    }

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw createError.BadRequest('La cantidad solicitada debe ser un número entero mayor a 0.');
    }

    itemsNormalizados.push({ productoId: String(prodId), cantidad });
  }

  // Agrupar cantidades si hay productos duplicados en la misma petición
  const mapaItems = new Map();
  for (const { productoId, cantidad } of itemsNormalizados) {
    mapaItems.set(productoId, (mapaItems.get(productoId) || 0) + cantidad);
  }

  // Ordenar IDs determinísticamente para reducir contención ante pedidos concurrentes
  const idsOrdenados = Array.from(mapaItems.keys()).sort();

  // 1. Fase de verificación previa en una sola consulta: existencia y stock
  const productos = await Product.find({ _id: { $in: idsOrdenados } });
  const productosPorId = new Map(
    productos.map((producto) => [String(producto._id), producto])
  );

  const productosValidados = [];
  for (const productoId of idsOrdenados) {
    const producto = productosPorId.get(productoId);
    if (!producto) {
      throw createError.NotFound(`No se encontró el producto con id '${productoId}'.`);
    }

    const cantidadRequerida = mapaItems.get(productoId);
    const stockActual = Number(producto.stock) || 0;
    if (stockActual < cantidadRequerida) {
      throw createError.BadRequest(
        `Stock insuficiente para "${producto.nombre}". Stock disponible: ${stockActual}, solicitado: ${cantidadRequerida}.`
      );
    }

    productosValidados.push({
      producto,
      cantidad: cantidadRequerida
    });
  }

  // 2. Fase de decremento atómico de stock con mecanismo de rollback ante colisiones
  const decrementosExitosos = [];
  let errorDecremento = null;

  try {
    for (const { producto, cantidad } of productosValidados) {
      const actualizado = await Product.findOneAndUpdate(
        { _id: producto._id, stock: { $gte: cantidad } },
        { $inc: { stock: -cantidad } },
        { returnDocument: 'after' }
      );

      if (!actualizado) {
        errorDecremento = createError.Conflict(
          `No fue posible reservar stock para "${producto.nombre}". Stock insuficiente o modificado concurrentemente.`
        );
        break;
      }

      decrementosExitosos.push({ producto: actualizado, cantidad });
    }
  } catch (err) {
    await revertirStock(decrementosExitosos, 'error_fase_decremento');
    throw err;
  }

  // Si falló algún decremento, revertir los que se hayan aplicado
  if (errorDecremento) {
    await revertirStock(decrementosExitosos, 'conflicto_stock');
    throw errorDecremento;
  }

  // 3. Fase de creación del pedido usando el documento devuelto por findOneAndUpdate
  try {
    let total = 0;
    const itemsParaGuardar = decrementosExitosos.map(({ producto, cantidad }) => {
      const precio = redondearMoneda(Number(producto.precio) || 0);
      const subtotal = redondearMoneda(precio * cantidad);
      total = redondearMoneda(total + subtotal);

      return {
        producto: producto._id,
        nombre: producto.nombre,
        precio,
        cantidad,
        subtotal
      };
    });

    const nuevoPedido = await Order.create({
      usuario: usuarioId,
      items: itemsParaGuardar,
      total,
      estado: 'confirmado'
    });

    return successResponse(res, { statusCode: 201, data: nuevoPedido });
  } catch (err) {
    // Rollback total del stock si falla la persistencia de la orden
    await revertirStock(decrementosExitosos, 'error_creacion_pedido');
    throw err;
  }
});

// Devuelve los pedidos del usuario autenticado (con paginación opcional)
const listarPedidosUsuario = asyncHandler(async (req, res) => {
  const usuarioId = obtenerUsuarioIdValido(req);
  const filtro = { usuario: usuarioId };
  const paginacion = obtenerParametrosPaginacion(req.query);

  if (paginacion) {
    const { numPage, numLimit } = paginacion;
    const [total, pedidos] = await Promise.all([
      Order.countDocuments(filtro),
      Order.find(filtro)
        .sort({ createdAt: -1, _id: -1 })
        .skip((numPage - 1) * numLimit)
        .limit(numLimit)
    ]);

    return successResponse(res, {
      data: pedidos,
      meta: {
        total,
        page: numPage,
        limit: numLimit,
        totalPages: Math.ceil(total / numLimit) || 1
      }
    });
  }

  const pedidos = await Order.find(filtro).sort({ createdAt: -1, _id: -1 });
  return successResponse(res, { data: pedidos });
});

// Devuelve todos los pedidos del sistema para administradores (con filtros y paginación opcional)
const listarTodosLosPedidos = asyncHandler(async (req, res) => {
  const { estado, busqueda, search } = req.query;
  const paginacion = obtenerParametrosPaginacion(req.query);
  const filtro = {};

  if (
    typeof estado === 'string' &&
    estado.trim() &&
    estado.trim().toLowerCase() !== 'todos'
  ) {
    filtro.estado = estado.trim().toLowerCase();
  }

  const termino =
    typeof busqueda === 'string' && busqueda.trim()
      ? busqueda.trim()
      : typeof search === 'string' && search.trim()
        ? search.trim()
        : '';

  if (termino) {
    const regex = crearRegexInsensible(termino);
    const usuariosCoincidentes = regex
      ? await User.find({
          $or: [{ nombre: { $regex: regex } }, { email: { $regex: regex } }]
        }).select('_id')
      : [];

    const condicionesOr = [];
    if (usuariosCoincidentes.length > 0) {
      condicionesOr.push({
        usuario: { $in: usuariosCoincidentes.map((u) => u._id) }
      });
    }

    if (OBJECT_ID_REGEX.test(termino)) {
      condicionesOr.push({ _id: new mongoose.Types.ObjectId(termino) });
    } else if (HEX_PARCIAL_REGEX.test(termino)) {
      condicionesOr.push({
        $expr: {
          $regexMatch: {
            input: { $toString: '$_id' },
            regex: termino,
            options: 'i'
          }
        }
      });
    }

    if (condicionesOr.length === 0) {
      if (paginacion) {
        return successResponse(res, {
          data: [],
          meta: {
            total: 0,
            page: paginacion.numPage,
            limit: paginacion.numLimit,
            totalPages: 1,
            montoTotal: 0
          }
        });
      }

      return successResponse(res, { data: [] });
    }

    filtro.$or = condicionesOr;
  }

  if (paginacion) {
    const { numPage, numLimit } = paginacion;
    const [total, agregado, pedidos] = await Promise.all([
      Order.countDocuments(filtro),
      Order.aggregate([
        { $match: filtro },
        { $group: { _id: null, montoTotal: { $sum: '$total' } } }
      ]),
      Order.find(filtro)
        .populate('usuario', 'nombre email rol')
        .sort({ createdAt: -1, _id: -1 })
        .skip((numPage - 1) * numLimit)
        .limit(numLimit)
    ]);

    return successResponse(res, {
      data: pedidos,
      meta: {
        total,
        page: numPage,
        limit: numLimit,
        totalPages: Math.ceil(total / numLimit) || 1,
        montoTotal: redondearMoneda(agregado[0]?.montoTotal || 0)
      }
    });
  }

  const pedidos = await Order.find(filtro)
    .populate('usuario', 'nombre email rol')
    .sort({ createdAt: -1, _id: -1 });

  return successResponse(res, { data: pedidos });
});

// Devuelve el detalle de un pedido específico del usuario o de cualquier usuario para ADMIN
const obtenerPedidoPorId = asyncHandler(async (req, res) => {
  const usuarioId = obtenerUsuarioIdValido(req);
  const { id } = req.params;

  if (!OBJECT_ID_REGEX.test(id)) {
    throw createError.BadRequest(`El id '${id}' no es válido`);
  }

  const pedido = await Order.findById(id)
    .populate('items.producto', 'nombre precio imagenUrl')
    .populate('usuario', 'nombre email rol');

  if (!pedido) {
    throw createError.NotFound(`No se encontró ningún pedido con id '${id}'.`);
  }

  const duenoId = String(pedido.usuario?._id || pedido.usuario);

  if (duenoId !== usuarioId && req.usuario?.rol !== ROL.ADMIN) {
    throw createError.Forbidden('No tenés permisos para visualizar este pedido.');
  }

  return successResponse(res, { data: pedido });
});

module.exports = {
  MAX_ITEMS_POR_PEDIDO,
  crearPedido,
  listarPedidosUsuario,
  listarTodosLosPedidos,
  obtenerPedidoPorId
};
