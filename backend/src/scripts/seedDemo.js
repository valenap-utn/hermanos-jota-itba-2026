const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const connectDB = require('../config/db');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { User, ROL } = require('../models/User');
const redondearMoneda = require('../utils/redondearMoneda');

const SALT_ROUNDS = 12;

const USUARIOS_DEMO = Object.freeze([
  { nombre: 'Sofía Navarro', email: 'sofia.demo@example.com' },
  { nombre: 'Lucas Fernández', email: 'lucas.demo@example.com' },
  { nombre: 'Martina Quiroga', email: 'martina.demo@example.com' },
]);

// 13 pedidos de ejemplo (8 de Sofía, 3 de Lucas, 2 de Martina) para probar paginación, filtros y 403
const PLAN_PEDIDOS_DEMO = Object.freeze([
  { usuarioIdx: 0, estado: 'confirmado', diasAtras: 1, items: [{ prodIdx: 0, cantidad: 2 }, { prodIdx: 1, cantidad: 1 }] },
  { usuarioIdx: 1, estado: 'pendiente', diasAtras: 2, items: [{ prodIdx: 2, cantidad: 1 }] },
  { usuarioIdx: 0, estado: 'enviado', diasAtras: 3, items: [{ prodIdx: 3, cantidad: 1 }, { prodIdx: 0, cantidad: 1 }] },
  { usuarioIdx: 2, estado: 'confirmado', diasAtras: 4, items: [{ prodIdx: 4, cantidad: 2 }] },
  { usuarioIdx: 0, estado: 'entregado', diasAtras: 5, items: [{ prodIdx: 1, cantidad: 3 }] },
  { usuarioIdx: 1, estado: 'enviado', diasAtras: 6, items: [{ prodIdx: 5, cantidad: 1 }, { prodIdx: 2, cantidad: 1 }] },
  { usuarioIdx: 0, estado: 'confirmado', diasAtras: 7, items: [{ prodIdx: 2, cantidad: 2 }] },
  { usuarioIdx: 0, estado: 'cancelado', diasAtras: 8, items: [{ prodIdx: 4, cantidad: 1 }] },
  { usuarioIdx: 2, estado: 'entregado', diasAtras: 9, items: [{ prodIdx: 0, cantidad: 1 }, { prodIdx: 3, cantidad: 2 }] },
  { usuarioIdx: 0, estado: 'entregado', diasAtras: 10, items: [{ prodIdx: 5, cantidad: 1 }] },
  { usuarioIdx: 1, estado: 'entregado', diasAtras: 11, items: [{ prodIdx: 1, cantidad: 1 }] },
  { usuarioIdx: 0, estado: 'pendiente', diasAtras: 12, items: [{ prodIdx: 3, cantidad: 1 }] },
  { usuarioIdx: 0, estado: 'entregado', diasAtras: 13, items: [{ prodIdx: 0, cantidad: 1 }, { prodIdx: 4, cantidad: 1 }] },
]);

function validarPasswordDemo(password) {
  if (typeof password !== 'string' || !password.trim()) {
    throw new Error('Debés configurar DEMO_USER_PASSWORD en backend/.env para ejecutar seed:demo.');
  }

  if (password.length < 8) {
    throw new Error('DEMO_USER_PASSWORD debe tener al menos 8 caracteres.');
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('DEMO_USER_PASSWORD no puede superar los 72 bytes.');
  }
}

function construirItemsPedido(definicionItems, productos) {
  let total = 0;

  const items = definicionItems.map(({ prodIdx, cantidad }) => {
    const producto = productos[prodIdx % productos.length];
    const precio = redondearMoneda(Number(producto.precio) || 0);
    const subtotal = redondearMoneda(precio * cantidad);
    total = redondearMoneda(total + subtotal);

    return {
      producto: producto._id,
      nombre: producto.nombre,
      precio,
      cantidad,
      subtotal,
    };
  });

  return { items, total };
}

async function seedDemo({
  reset = false,
  force = false,
  password = process.env.DEMO_USER_PASSWORD,
  nodeEnv = process.env.NODE_ENV,
  gestionarConexion = true,
} = {}) {
  if (nodeEnv === 'production' && !force) {
    throw new Error(
      'seed:demo está bloqueado en producción. Usá --force solo si querés cargar datos de demostración conscientemente.'
    );
  }

  validarPasswordDemo(password);

  if (gestionarConexion) {
    await connectDB();
  }

  try {
    await User.init();

    const productos = await Product.find().sort({ nombre: 1, _id: 1 }).limit(12);
    if (productos.length === 0) {
      throw new Error(
        'No hay productos cargados en la base de datos. Ejecutá primero `npm run seed`.'
      );
    }

    let passwordHashCache = null;
    const usuariosCreados = [];
    let usuariosNuevos = 0;

    for (const datos of USUARIOS_DEMO) {
      const email = datos.email.toLowerCase();
      let usuario = await User.findOne({ email });

      if (usuario) {
        if (usuario.rol !== ROL.CLIENTE) {
          throw new Error(
            `El email demo '${email}' pertenece a un usuario con rol ${usuario.rol}. Operación cancelada.`
          );
        }
      } else {
        if (!passwordHashCache) {
          passwordHashCache = await bcrypt.hash(password, SALT_ROUNDS);
        }

        usuario = await User.create({
          nombre: datos.nombre,
          email,
          rol: ROL.CLIENTE,
          passwordHash: passwordHashCache,
        });
        usuariosNuevos += 1;
      }

      usuariosCreados.push(usuario);
    }

    const demoUserIds = usuariosCreados.map((u) => u._id);

    if (reset) {
      await Order.deleteMany({ usuario: { $in: demoUserIds } });
    }

    const conteoPrevioPorUsuario = new Map();
    for (const usuario of usuariosCreados) {
      const existentes = await Order.countDocuments({ usuario: usuario._id });
      conteoPrevioPorUsuario.set(String(usuario._id), existentes);
    }

    const ahora = Date.now();
    const ordenesAInsertar = [];

    for (const plan of PLAN_PEDIDOS_DEMO) {
      const usuario = usuariosCreados[plan.usuarioIdx];
      if ((conteoPrevioPorUsuario.get(String(usuario._id)) || 0) > 0) {
        continue;
      }

      const { items, total } = construirItemsPedido(plan.items, productos);
      const fecha = new Date(ahora - plan.diasAtras * 24 * 60 * 60 * 1000);

      ordenesAInsertar.push({
        usuario: usuario._id,
        items,
        total,
        estado: plan.estado,
        createdAt: fecha,
        updatedAt: fecha,
      });
    }

    if (ordenesAInsertar.length > 0) {
      await Order.insertMany(ordenesAInsertar);
    }

    return {
      usuariosNuevos,
      usuariosTotales: usuariosCreados.length,
      pedidosCreados: ordenesAInsertar.length,
      emailsDemo: USUARIOS_DEMO.map((u) => u.email),
    };
  } finally {
    if (gestionarConexion) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  const force = process.argv.includes('--force');

  seedDemo({ reset, force })
    .then((resumen) => {
      console.log(
        `[Seed Demo] Usuarios demo: ${resumen.usuariosTotales} (${resumen.usuariosNuevos} nuevos). Pedidos creados: ${resumen.pedidosCreados}.`
      );
      console.log(`[Seed Demo] Cuentas disponibles: ${resumen.emailsDemo.join(', ')}`);
    })
    .catch((error) => {
      console.error('[Seed Demo] Error:', error.message);
      process.exitCode = 1;
    });
}

module.exports = {
  USUARIOS_DEMO,
  PLAN_PEDIDOS_DEMO,
  seedDemo,
};
