const request = require('supertest');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const app = require('../../src/app');
const { MAX_ITEMS_POR_PEDIDO } = require('../../src/controllers/pedidosController');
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

    it('rechaza GET /api/pedidos/:id sin token con 401', async () => {
      const validId = new mongoose.Types.ObjectId().toString();
      const res = await request(app).get(`/api/pedidos/${validId}`);

      expect(res.status).toBe(401);
    });

    it('rechaza GET /api/pedidos/admin sin token con 401', async () => {
      const res = await request(app).get('/api/pedidos/admin');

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

    it('rechaza pedidos que superan el máximo de ítems permitidos', async () => {
      const { token } = await registrarYLoguear();
      const validId = new mongoose.Types.ObjectId().toString();
      const items = Array.from({ length: MAX_ITEMS_POR_PEDIDO + 1 }, () => ({
        id: validId,
        cantidad: 1,
      }));

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({ items });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/no puede superar los/i);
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

    it('rechaza GET /api/pedidos/:id con formato de id inválido (400)', async () => {
      const { token } = await registrarYLoguear();

      const res = await request(app)
        .get('/api/pedidos/id-invalido')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/no es válido/i);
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
      expect(resAdmin.body.data.usuario).toMatchObject({
        email: 'dueno@example.com',
        rol: ROL.CLIENTE,
      });
      expect(resAdmin.body.data.usuario.passwordHash).toBeUndefined();
    });

    it('rechaza GET /api/pedidos/admin para rol CLIENTE (403) y lista todos los pedidos para ADMIN (200)', async () => {
      const { token: tokenU1 } = await registrarYLoguear({
        nombre: 'Cliente Uno',
        email: 'cliente1@example.com',
      });
      const { token: tokenU2 } = await registrarYLoguear({
        nombre: 'Cliente Dos',
        email: 'cliente2@example.com',
      });
      const { token: tokenAdmin, usuario: adminUser } = await registrarYLoguear({
        nombre: 'Admin Pedidos',
        email: 'admin-pedidos@example.com',
      });
      await User.findByIdAndUpdate(adminUser._id, { rol: ROL.ADMIN });

      const producto = await crearProductoDB({ precio: 20000, stock: 10 });

      await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenU1}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });

      await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenU2}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] });

      const resCliente = await request(app)
        .get('/api/pedidos/admin')
        .set('Authorization', `Bearer ${tokenU1}`);
      expect(resCliente.status).toBe(403);

      const resAdmin = await request(app)
        .get('/api/pedidos/admin')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.status).toBe('success');
      expect(resAdmin.body.data).toHaveLength(2);
      const emails = resAdmin.body.data.map((pedido) => pedido.usuario?.email);
      expect(emails).toEqual(expect.arrayContaining(['cliente1@example.com', 'cliente2@example.com']));
      resAdmin.body.data.forEach((pedido) => {
        expect(pedido.usuario.passwordHash).toBeUndefined();
      });
    });

    it('soporta paginación opcional con page y limit/size en GET /api/pedidos', async () => {
      const { token } = await registrarYLoguear({ email: 'paginado@example.com' });
      const producto = await crearProductoDB({ precio: 10000, stock: 20 });

      for (let i = 0; i < 3; i += 1) {
        await request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });
      }

      const resPag1 = await request(app)
        .get('/api/pedidos?page=1&limit=2')
        .set('Authorization', `Bearer ${token}`);

      expect(resPag1.status).toBe(200);
      expect(resPag1.body.data).toHaveLength(2);
      expect(resPag1.body.meta).toEqual({
        total: 3,
        page: 1,
        limit: 2,
        totalPages: 2,
      });

      const resPag2 = await request(app)
        .get('/api/pedidos?page=2&size=2')
        .set('Authorization', `Bearer ${token}`);

      expect(resPag2.status).toBe(200);
      expect(resPag2.body.data).toHaveLength(1);
      expect(resPag2.body.meta).toEqual({
        total: 3,
        page: 2,
        limit: 2,
        totalPages: 2,
      });
    });

    it('soporta paginación, búsqueda por cliente/id, filtro de estado y montoTotal en GET /api/pedidos/admin', async () => {
      const { token: tokenMaria } = await registrarYLoguear({
        nombre: 'María López',
        email: 'maria@example.com',
      });
      const { token: tokenCarlos } = await registrarYLoguear({
        nombre: 'Carlos Pérez',
        email: 'carlos@example.com',
      });
      const { token: tokenAdmin, usuario: adminUser } = await registrarYLoguear({
        nombre: 'Admin Paginado',
        email: 'admin-pag@example.com',
      });
      await User.findByIdAndUpdate(adminUser._id, { rol: ROL.ADMIN });

      const producto = await crearProductoDB({ precio: 15000, stock: 20 });

      const p1 = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenMaria}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });
      await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenMaria}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] });
      const p3 = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${tokenCarlos}`)
        .send({ items: [{ id: producto._id.toString(), cantidad: 1 }] });

      await Order.findByIdAndUpdate(p3.body.data._id, { estado: 'enviado' });

      const resPaginado = await request(app)
        .get('/api/pedidos/admin?page=1&limit=2')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resPaginado.status).toBe(200);
      expect(resPaginado.body.data).toHaveLength(2);
      expect(resPaginado.body.meta).toEqual({
        total: 3,
        page: 1,
        limit: 2,
        totalPages: 2,
        montoTotal: 60000,
      });

      const resBusqueda = await request(app)
        .get('/api/pedidos/admin?busqueda=maria&page=1&limit=1')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resBusqueda.status).toBe(200);
      expect(resBusqueda.body.data).toHaveLength(1);
      expect(resBusqueda.body.meta).toEqual({
        total: 2,
        page: 1,
        limit: 1,
        totalPages: 2,
        montoTotal: 45000,
      });

      const resEstado = await request(app)
        .get('/api/pedidos/admin?estado=enviado&page=1&limit=6')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resEstado.status).toBe(200);
      expect(resEstado.body.data).toHaveLength(1);
      expect(resEstado.body.data[0]._id).toBe(p3.body.data._id);
      expect(resEstado.body.meta.montoTotal).toBe(15000);

      const resPorId = await request(app)
        .get(`/api/pedidos/admin?busqueda=${p1.body.data._id}&page=1&limit=6`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resPorId.status).toBe(200);
      expect(resPorId.body.data).toHaveLength(1);
      expect(resPorId.body.data[0]._id).toBe(p1.body.data._id);
    });

    it('responde 404 en GET /api/pedidos/:id cuando el pedido no existe', async () => {
      const { token } = await registrarYLoguear();
      const idInexistente = new mongoose.Types.ObjectId().toString();

      const res = await request(app)
        .get(`/api/pedidos/${idInexistente}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/No se encontró ningún pedido/i);
    });

    it('agrupa productos duplicados y redondea montos decimales a 2 decimales', async () => {
      const { token } = await registrarYLoguear();
      const prod1 = await crearProductoDB({ nombre: 'Lámpara', precio: 19.99, stock: 10 });
      const prod2 = await crearProductoDB({ nombre: 'Florero', precio: 0.1, stock: 10 });
      const prod3 = await crearProductoDB({ nombre: 'Posavaso', precio: 0.2, stock: 10 });

      const res = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [
            { id: prod1._id.toString(), cantidad: 1 },
            { id: prod1._id.toString(), cantidad: 2 },
            { id: prod2._id.toString(), cantidad: 1 },
            { id: prod3._id.toString(), cantidad: 1 },
          ],
        });

      expect(res.status).toBe(201);
      const itemLampara = res.body.data.items.find(
        (item) => item.producto === prod1._id.toString()
      );
      expect(itemLampara.cantidad).toBe(3);
      expect(itemLampara.subtotal).toBe(59.97);
      expect(res.body.data.total).toBe(60.27);

      const prod1Actualizado = await Product.findById(prod1._id);
      expect(prod1Actualizado.stock).toBe(7);
    });

    it('calcula precio y subtotal usando el documento actualizado por findOneAndUpdate', async () => {
      const { token } = await registrarYLoguear();
      const producto = await crearProductoDB({ nombre: 'Mesa Actualizable', precio: 1000, stock: 5 });

      const originalFindOneAndUpdate = Product.findOneAndUpdate.bind(Product);
      const spy = jest.spyOn(Product, 'findOneAndUpdate').mockImplementation(async (filtro, update, opciones) => {
        await Product.updateOne({ _id: producto._id }, { $set: { precio: 1500.5 } });
        return originalFindOneAndUpdate(filtro, update, opciones);
      });

      try {
        const res = await request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] });

        expect(res.status).toBe(201);
        expect(res.body.data.items[0].precio).toBe(1500.5);
        expect(res.body.data.items[0].subtotal).toBe(3001);
        expect(res.body.data.total).toBe(3001);
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('Concurrencia y rollback de stock', () => {
    it('maneja pedidos concurrentes sobre el mismo stock sin dejar stock negativo', async () => {
      const { token: token1 } = await registrarYLoguear({ email: 'conc1@example.com' });
      const { token: token2 } = await registrarYLoguear({ email: 'conc2@example.com' });
      const producto = await crearProductoDB({ nombre: 'Escritorio Limitado', stock: 3 });

      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token1}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] }),
        request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token2}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] }),
      ]);

      const estados = [res1.status, res2.status].sort((a, b) => a - b);
      expect(estados[0]).toBe(201);
      expect([400, 409]).toContain(estados[1]);

      const productoFinal = await Product.findById(producto._id);
      expect(productoFinal.stock).toBe(1);

      const totalOrdenes = await Order.countDocuments();
      expect(totalOrdenes).toBe(1);
    });

    it('revierte el stock del primer producto si falla la reserva atómica del segundo (409)', async () => {
      const { token } = await registrarYLoguear();
      const prodA = await crearProductoDB({ nombre: 'Producto A', stock: 5 });
      const prodB = await crearProductoDB({ nombre: 'Producto B', stock: 3 });

      const originalFindOneAndUpdate = Product.findOneAndUpdate.bind(Product);
      let llamadas = 0;
      const spy = jest.spyOn(Product, 'findOneAndUpdate').mockImplementation((filtro, update, opciones) => {
        llamadas += 1;
        if (llamadas === 2) {
          return Promise.resolve(null);
        }
        return originalFindOneAndUpdate(filtro, update, opciones);
      });

      try {
        const res = await request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token}`)
          .send({
            items: [
              { id: prodA._id.toString(), cantidad: 2 },
              { id: prodB._id.toString(), cantidad: 2 },
            ],
          });

        expect(res.status).toBe(409);
        expect(res.body.message).toMatch(/No fue posible reservar stock/i);
      } finally {
        spy.mockRestore();
      }

      const [prodAFinal, prodBFinal] = await Promise.all([
        Product.findById(prodA._id),
        Product.findById(prodB._id),
      ]);
      expect(prodAFinal.stock).toBe(5);
      expect(prodBFinal.stock).toBe(3);
      expect(await Order.countDocuments()).toBe(0);
    });

    it('revierte el stock si falla Order.create (500)', async () => {
      const { token } = await registrarYLoguear();
      const producto = await crearProductoDB({ nombre: 'Biblioteca', stock: 6 });

      const createSpy = jest
        .spyOn(Order, 'create')
        .mockRejectedValueOnce(new Error('Fallo simulado al persistir orden'));

      try {
        const res = await request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 4 }] });

        expect(res.status).toBe(500);
      } finally {
        createSpy.mockRestore();
      }

      const productoFinal = await Product.findById(producto._id);
      expect(productoFinal.stock).toBe(6);
      expect(await Order.countDocuments()).toBe(0);
    });

    it('registra log crítico y preserva el error original si también falla el rollback', async () => {
      const { token } = await registrarYLoguear();
      const producto = await crearProductoDB({ nombre: 'Aparador', stock: 4 });

      const createSpy = jest
        .spyOn(Order, 'create')
        .mockRejectedValueOnce(new Error('Fallo de persistencia'));
      const rollbackSpy = jest
        .spyOn(Product, 'updateOne')
        .mockRejectedValueOnce(new Error('Fallo de conexión en rollback'));
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      try {
        const res = await request(app)
          .post('/api/pedidos')
          .set('Authorization', `Bearer ${token}`)
          .send({ items: [{ id: producto._id.toString(), cantidad: 2 }] });

        expect(res.status).toBe(500);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          expect.stringContaining('[CRITICAL][PEDIDOS_ROLLBACK]'),
          expect.objectContaining({
            contexto: 'error_creacion_pedido',
            fallos: expect.arrayContaining([
              expect.objectContaining({
                productoId: producto._id.toString(),
                cantidad: 2,
              }),
            ]),
          })
        );
      } finally {
        createSpy.mockRestore();
        rollbackSpy.mockRestore();
        consoleErrorSpy.mockRestore();
      }
    });
  });
});
