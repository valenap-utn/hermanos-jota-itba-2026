const bcrypt = require('bcrypt');
const Product = require('../../src/models/Product');
const Order = require('../../src/models/Order');
const { User, ROL } = require('../../src/models/User');
const { seedDemo, USUARIOS_DEMO, PLAN_PEDIDOS_DEMO } = require('../../src/scripts/seedDemo');
const { conectarDB, limpiarDB, desconectarDB } = require('../helpers/testDb');

beforeAll(async () => {
  await conectarDB();
}, 120000);

beforeEach(limpiarDB);

afterAll(async () => {
  await desconectarDB();
});

async function sembrarProductosMinimos() {
  return Product.insertMany([
    { nombre: 'Mesa Pampa', descripcion: 'Mesa de roble', precio: 150000, stock: 10, imagenUrl: '/assets/img/mesa.webp' },
    { nombre: 'Silla Córdoba', descripcion: 'Silla de madera', precio: 45000, stock: 20, imagenUrl: '/assets/img/silla.webp' },
    { nombre: 'Biblioteca Sur', descripcion: 'Biblioteca amplia', precio: 98000, stock: 8, imagenUrl: '/assets/img/biblio.webp' },
  ]);
}

describe('seedDemo', () => {
  it('bloquea la ejecución en NODE_ENV=production sin --force', async () => {
    await expect(
      seedDemo({
        nodeEnv: 'production',
        password: 'DemoPassword123',
        gestionarConexion: false,
      })
    ).rejects.toThrow(/bloqueado en producción/i);
  });

  it('rechaza contraseñas faltantes o inválidas', async () => {
    await expect(
      seedDemo({
        nodeEnv: 'development',
        password: '   ',
        gestionarConexion: false,
      })
    ).rejects.toThrow(/DEMO_USER_PASSWORD/i);

    await expect(
      seedDemo({
        nodeEnv: 'development',
        password: 'corta',
        gestionarConexion: false,
      })
    ).rejects.toThrow(/al menos 8 caracteres/i);
  });

  it('falla con mensaje claro si no existen productos en la base', async () => {
    await expect(
      seedDemo({
        nodeEnv: 'development',
        password: 'DemoPassword123',
        gestionarConexion: false,
      })
    ).rejects.toThrow(/npm run seed/i);
  });

  it('crea usuarios demo, 13 pedidos variados y es idempotente en ejecuciones repetidas', async () => {
    await sembrarProductosMinimos();

    const primerResultado = await seedDemo({
      nodeEnv: 'development',
      password: 'DemoPassword123',
      gestionarConexion: false,
    });

    expect(primerResultado.usuariosNuevos).toBe(USUARIOS_DEMO.length);
    expect(primerResultado.pedidosCreados).toBe(PLAN_PEDIDOS_DEMO.length);

    const sofia = await User.findOne({ email: 'sofia.demo@example.com' }).select('+passwordHash');
    expect(sofia).not.toBeNull();
    expect(sofia.rol).toBe(ROL.CLIENTE);
    expect(await bcrypt.compare('DemoPassword123', sofia.passwordHash)).toBe(true);

    expect(await Order.countDocuments({ usuario: sofia._id })).toBe(8);
    expect(await Order.countDocuments()).toBe(13);

    const segundoResultado = await seedDemo({
      nodeEnv: 'development',
      password: 'DemoPassword123',
      gestionarConexion: false,
    });

    expect(segundoResultado.usuariosNuevos).toBe(0);
    expect(segundoResultado.pedidosCreados).toBe(0);
    expect(await Order.countDocuments()).toBe(13);
  });

  it('con --reset regenera solo pedidos demo sin eliminar pedidos de usuarios reales', async () => {
    const productos = await sembrarProductosMinimos();
    const passwordHash = await bcrypt.hash('RealPassword123', 10);
    const usuarioReal = await User.create({
      nombre: 'Usuario Real',
      email: 'real@example.com',
      rol: ROL.CLIENTE,
      passwordHash,
    });

    const pedidoReal = await Order.create({
      usuario: usuarioReal._id,
      items: [{
        producto: productos[0]._id,
        nombre: productos[0].nombre,
        precio: productos[0].precio,
        cantidad: 1,
        subtotal: productos[0].precio,
      }],
      total: productos[0].precio,
      estado: 'confirmado',
    });

    await seedDemo({
      nodeEnv: 'development',
      password: 'DemoPassword123',
      gestionarConexion: false,
    });

    await seedDemo({
      reset: true,
      nodeEnv: 'development',
      password: 'DemoPassword123',
      gestionarConexion: false,
    });

    expect(await Order.findById(pedidoReal._id)).not.toBeNull();
    expect(await Order.countDocuments()).toBe(14);
  });

  it('cancela la operación si un email demo pertenece a un ADMIN', async () => {
    await sembrarProductosMinimos();
    const passwordHash = await bcrypt.hash('AdminPassword123', 10);
    await User.create({
      nombre: 'Admin Existente',
      email: 'sofia.demo@example.com',
      rol: ROL.ADMIN,
      passwordHash,
    });

    await expect(
      seedDemo({
        nodeEnv: 'development',
        password: 'DemoPassword123',
        gestionarConexion: false,
      })
    ).rejects.toThrow(/rol ADMIN/i);
  });
});
