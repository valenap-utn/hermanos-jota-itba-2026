const request = require('supertest');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const app = require('../../src/app');
const Product = require('../../src/models/Product');
const Order = require('../../src/models/Order');
const { User, ROL } = require('../../src/models/User');
const { conectarDB, limpiarDB, desconectarDB } = require('../helpers/testDb');
const { datosUsuario } = require('../helpers/userFactory');

const JWT_SECRET_TEST = randomBytes(32).toString('hex');
const envOriginal = process.env;

beforeAll(async () => {
  process.env = {
    ...envOriginal,
    JWT_SECRET: JWT_SECRET_TEST,
    JWT_EXPIRES_IN: '1h',
  };

  await conectarDB();
}, 120000);

beforeEach(limpiarDB);

afterAll(async () => {
  try {
    await desconectarDB();
  } finally {
    process.env = envOriginal;
  }
});

async function registrarYLoguear(overrides = {}) {
  const datos = datosUsuario(overrides);
  await request(app).post('/api/auth/register').send(datos);
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: datos.email, password: datos.password });

  return {
    token: loginRes.body.data.token,
    usuario: loginRes.body.data.usuario,
  };
}

function crearProductoDB(overrides = {}) {
  return Product.create({
    nombre: 'Mesa Ratona Jota',
    descripcion: 'Mesa de madera maciza',
    precio: 45000,
    stock: 10,
    imagenUrl: '/assets/img/mesa.webp',
    ...overrides,
  });
}

describe('Pedidos API (/api/pedidos)', () => {
  describe('Seguridad', () => {
    it('rechaza POST /api/pedidos sin token con 401', async () => {
      const res = await request(app).post('/api/pedidos').send({ items: [] });

      expect(res.status).toBe(401);
      expect(res.body.status).toBe('fail');
      expect(res.body.message).toMatch(/Token de autenticación requerido/i);
    });

    it('rechaza GET /api/pedidos sin token con 401', async () => {
      const res = await request(app).get('/api/pedidos');

      expect(res.status).toBe(401);
    });
  });

  describe('Validaciones de entrada (400)', () => {
    it('rechaza items vacío', async () => {
      const { token } = await registrarYLoguear();

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [] });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/debe incluir una lista no vacía/i);
    });

    it('rechaza id de producto con formato inválido', async () => {
      const { token } = await registrarYLoguear();

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ id: 'invalido-123', cantidad: 1 }] });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Identificador de producto inválido/i);
    });

    it('rechaza cantidad menor o igual a cero', async () => {
      const { token } = await registrarYLoguear();
      const validId = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ id: validId, cantidad: 0 }] });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cantidad solicitada debe ser un número entero mayor a 0/i);
    });
  });

  describe('Validación de producto y stock', () => {
    it('responde 404 si el producto no existe', async () => {
      const { token } = await registrarYLoguear();
      const validId = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ id: validId, cantidad: 2 }] });

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/No se encontró el producto/i);
    });

    it('responde 400 si el stock es insuficiente', async () => {
      const { token } = await registrarYLoguear();
      const producto = await crearProductoDB({ nombre: 'Silla Roble', precio: 25000, stock: 2 });

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 5 }] });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Stock insuficiente/i);
    });
  });

  describe('Creación, listado y autorización de pedidos', () => {
    it('crea pedido (201), calcula precios en servidor, descuenta stock y persiste', async () => {
      const { token, usuario } = await registrarYLoguear();
      const producto = await crearProductoDB({ precio: 45000, stock: 10 });

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [{ id: producto._id.toString(), cantidad: 2, precio: 10 }],
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.total).toBe(90000);
      expect(res.body.data.items[0].precio).toBe(45000);
      expect(res.body.data.items[0].subtotal).toBe(90000);
      expect(res.body.data.usuario).toBe(usuario._id);

      const productoActualizado = await Product.findById(producto._id);
      expect(productoActualizado.stock).toBe(8);

      const ordenEnDB = await Order.findById(res.body.data._id);
      expect(ordenEnDB).not.toBeNull();
    });

    it('lista solo los pedidos del usuario autenticado (200)', async () => {
      const { token, usuario } = await registrarYLoguear({ email: 'u1@example.com' });
      const { token: token2 } = await registrarYLoguear({ email: 'u2@example.com' });
      const producto = await crearProductoDB({ stock: 10 });

      await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });

      await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token2}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] });

      const res = await request(app)
        .get('/api/pedidos')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].usuario).toBe(usuario._id);
      expect(res.body.data[0].total).toBe(45000);
    });

    it('prohíbe ver un pedido ajeno (403) y permite acceso al dueño o ADMIN (200)', async () => {
      const { token: tokenDueno } = await registrarYLoguear({ email: 'dueno@example.com' });
      const { token: tokenOtro } = await registrarYLoguear({ email: 'otro@example.com' });
      const { token: tokenAdmin, usuario: adminUser } = await registrarYLoguear({ email: 'admin@example.com' });
      await User.findByIdAndUpdate(adminUser._id, { rol: ROL.ADMIN });

      const producto = await crearProductoDB({ stock: 5 });
      const crearRes = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenDueno}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });

      const pedidoId = crearRes.body.data._id;

      const resOtro = await request(app)
        .get(`/api/pedidos/${pedidoId}`)
        .set('Authorization', `Bearer ${tokenOtro}`);
      expect(resOtro.status).toBe(403);

      const resDueno = await request(app)
        .get(`/api/pedidos/${pedidoId}`)
        .set('Authorization', `Bearer ${tokenDueno}`);
      expect(resDueno.status).toBe(200);

      const resAdmin = await request(app)
        .get(`/api/pedidos/${pedidoId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);
      expect(resAdmin.status).toBe(200);
    });
  });
});
