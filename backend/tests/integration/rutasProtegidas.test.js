jest.mock('../../src/utils/subirACloudinary', () => ({
    subirACloudinary: jest.fn(),
}));

const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');

const app = require('../../src/app');
const { User, ROL } = require('../../src/models/User');
const Product = require('../../src/models/Product');
const Category = require('../../src/models/Category');
const { subirACloudinary } = require('../../src/utils/subirACloudinary');
const {
    conectarDB,
    limpiarDB,
    desconectarDB,
} = require('../helpers/testDb');

const JWT_SECRET_TEST = randomBytes(32).toString('hex');
const JWT_EXPIRES_IN_TEST = '1h';

// Imagen PNG 1x1 válida para pruebas de subida de archivos
const PNG_VALIDO = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489' +
        '0000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
);

const PRODUCTO_PAYLOAD = {
    nombre: 'Mesa Pampa',
    descripcion: 'Mesa artesanal de madera maciza',
    precio: 120000,
    stock: 5,
    imagenUrl: '/assets/img/mesa-comedor-pampa.webp',
};

const envOriginal = process.env;
let passwordHashTest;

beforeAll(async () => {
    process.env = {
        ...envOriginal,
        JWT_SECRET: JWT_SECRET_TEST,
        JWT_EXPIRES_IN: JWT_EXPIRES_IN_TEST,
    };

    passwordHashTest = await bcrypt.hash('Prueba1234', 4);
    await conectarDB();
}, 120000);

beforeEach(async () => {
    await limpiarDB();
    subirACloudinary.mockResolvedValue('https://res.cloudinary.com/demo/image/upload/test.webp');
});

afterAll(async () => {
    try {
        await desconectarDB();
    } finally {
        process.env = envOriginal;
    }
});

async function crearUsuarioConToken({ nombre, email, rol }) {
    const usuario = await User.create({
        nombre,
        email,
        passwordHash: passwordHashTest,
        rol,
    });

    const token = jwt.sign({ rol: usuario.rol }, JWT_SECRET_TEST, {
        subject: usuario._id.toString(),
        algorithm: 'HS256',
        expiresIn: JWT_EXPIRES_IN_TEST,
    });

    return { usuario, token };
}

describe('Autorización y rutas protegidas', () => {
    describe('Rutas públicas (acceso sin token)', () => {
        it('GET /api/healthcheck responde 200 sin autenticación', async () => {
            const res = await request(app).get('/api/healthcheck');
            expect(res.status).toBe(200);
        });

        it('GET /api/productos responde 200 sin autenticación', async () => {
            const res = await request(app).get('/api/productos');
            expect(res.status).toBe(200);
            expect(res.body.status).toBe('success');
        });

        it('GET /api/categorias responde 200 sin autenticación', async () => {
            const res = await request(app).get('/api/categorias');
            expect(res.status).toBe(200);
            expect(res.body.status).toBe('success');
        });
    });

    describe('Rechazo sin autenticación (401)', () => {
        const idFicticio = new mongoose.Types.ObjectId().toString();

        it('POST /api/productos sin token responde 401', async () => {
            const res = await request(app)
                .post('/api/productos')
                .send(PRODUCTO_PAYLOAD);

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('PUT /api/productos/:id sin token responde 401', async () => {
            const res = await request(app)
                .put(`/api/productos/${idFicticio}`)
                .send(PRODUCTO_PAYLOAD);

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('DELETE /api/productos/:id sin token responde 401', async () => {
            const res = await request(app).delete(`/api/productos/${idFicticio}`);

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('POST /api/categorias sin token responde 401', async () => {
            const res = await request(app)
                .post('/api/categorias')
                .send({ nombre: 'Dormitorio' });

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('DELETE /api/categorias/:id sin token responde 401', async () => {
            const res = await request(app).delete(`/api/categorias/${idFicticio}`);

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('POST /api/uploads/productos sin token responde 401 antes de procesar la imagen', async () => {
            const res = await request(app)
                .post('/api/uploads/productos')
                .attach('imagen', PNG_VALIDO, {
                    filename: 'prueba.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
            expect(subirACloudinary).not.toHaveBeenCalled();
        });
    });

    describe('Rechazo de tokens inválidos o expirados (401)', () => {
        it('rechaza un header sin esquema Bearer', async () => {
            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', 'Basic dXNlcjpwYXNz')
                .send({ nombre: 'Living' });

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('rechaza un token firmado con otro secreto', async () => {
            const { usuario } = await crearUsuarioConToken({
                nombre: 'Admin Uno',
                email: 'admin1@hermanosjota.com',
                rol: ROL.ADMIN,
            });

            const tokenInvalido = jwt.sign(
                { rol: ROL.ADMIN },
                randomBytes(32).toString('hex'),
                {
                    subject: usuario._id.toString(),
                    algorithm: 'HS256',
                    expiresIn: '1h',
                }
            );

            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', `Bearer ${tokenInvalido}`)
                .send({ nombre: 'Living' });

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });

        it('rechaza un token expirado', async () => {
            const { usuario } = await crearUsuarioConToken({
                nombre: 'Admin Dos',
                email: 'admin2@hermanosjota.com',
                rol: ROL.ADMIN,
            });

            const tokenExpirado = jwt.sign(
                { rol: ROL.ADMIN },
                JWT_SECRET_TEST,
                {
                    subject: usuario._id.toString(),
                    algorithm: 'HS256',
                    expiresIn: -10,
                }
            );

            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', `Bearer ${tokenExpirado}`)
                .send({ nombre: 'Living' });

            expect(res.status).toBe(401);
            expect(res.body.status).toBe('fail');
        });
    });

    describe('Autorización por rol: CLIENTE rechazado (403)', () => {
        let tokenCliente;
        let producto;
        let categoria;

        beforeEach(async () => {
            const creado = await crearUsuarioConToken({
                nombre: 'Cliente Prueba',
                email: 'cliente@hermanosjota.com',
                rol: ROL.CLIENTE,
            });
            tokenCliente = creado.token;

            producto = await Product.create(PRODUCTO_PAYLOAD);
            categoria = await Category.create({ nombre: 'Mesas' });
        });

        it('POST /api/productos con rol CLIENTE responde 403', async () => {
            const res = await request(app)
                .post('/api/productos')
                .set('Authorization', `Bearer ${tokenCliente}`)
                .send(PRODUCTO_PAYLOAD);

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
        });

        it('PUT /api/productos/:id con rol CLIENTE responde 403', async () => {
            const res = await request(app)
                .put(`/api/productos/${producto._id}`)
                .set('Authorization', `Bearer ${tokenCliente}`)
                .send({ ...PRODUCTO_PAYLOAD, nombre: 'Mesa Modificada' });

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
        });

        it('DELETE /api/productos/:id con rol CLIENTE responde 403', async () => {
            const res = await request(app)
                .delete(`/api/productos/${producto._id}`)
                .set('Authorization', `Bearer ${tokenCliente}`);

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
            expect(await Product.findById(producto._id)).not.toBeNull();
        });

        it('POST /api/categorias con rol CLIENTE responde 403', async () => {
            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', `Bearer ${tokenCliente}`)
                .send({ nombre: 'Sillas' });

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
        });

        it('DELETE /api/categorias/:id con rol CLIENTE responde 403', async () => {
            const res = await request(app)
                .delete(`/api/categorias/${categoria._id}`)
                .set('Authorization', `Bearer ${tokenCliente}`);

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
            expect(await Category.findById(categoria._id)).not.toBeNull();
        });

        it('POST /api/uploads/productos con rol CLIENTE responde 403 antes de subir imagen', async () => {
            const res = await request(app)
                .post('/api/uploads/productos')
                .set('Authorization', `Bearer ${tokenCliente}`)
                .attach('imagen', PNG_VALIDO, {
                    filename: 'prueba.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
            expect(subirACloudinary).not.toHaveBeenCalled();
        });

        it('rechaza con 403 a un usuario degradado de ADMIN a CLIENTE en MongoDB aunque su token siga vigente', async () => {
            const { usuario: exAdmin, token: tokenExAdmin } =
                await crearUsuarioConToken({
                    nombre: 'Ex Admin',
                    email: 'exadmin@hermanosjota.com',
                    rol: ROL.ADMIN,
                });

            await User.findByIdAndUpdate(exAdmin._id, { rol: ROL.CLIENTE });

            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', `Bearer ${tokenExAdmin}`)
                .send({ nombre: 'Escritorios' });

            expect(res.status).toBe(403);
            expect(res.body.status).toBe('fail');
        });
    });

    describe('Autorización exitosa: ADMIN permitido', () => {
        let tokenAdmin;

        beforeEach(async () => {
            const creado = await crearUsuarioConToken({
                nombre: 'Admin Principal',
                email: 'admin@hermanosjota.com',
                rol: ROL.ADMIN,
            });
            tokenAdmin = creado.token;
        });

        it('POST /api/productos permite crear producto a ADMIN (201)', async () => {
            const res = await request(app)
                .post('/api/productos')
                .set('Authorization', `Bearer ${tokenAdmin}`)
                .send(PRODUCTO_PAYLOAD);

            expect(res.status).toBe(201);
            expect(res.body.status).toBe('success');
            expect(res.body.data.nombre).toBe(PRODUCTO_PAYLOAD.nombre);
        });

        it('PUT /api/productos/:id permite actualizar producto a ADMIN (200)', async () => {
            const producto = await Product.create(PRODUCTO_PAYLOAD);

            const res = await request(app)
                .put(`/api/productos/${producto._id}`)
                .set('Authorization', `Bearer ${tokenAdmin}`)
                .send({ ...PRODUCTO_PAYLOAD, nombre: 'Mesa Pampa Actualizada' });

            expect(res.status).toBe(200);
            expect(res.body.status).toBe('success');
            expect(res.body.data.nombre).toBe('Mesa Pampa Actualizada');
        });

        it('DELETE /api/productos/:id permite eliminar producto a ADMIN (200)', async () => {
            const producto = await Product.create(PRODUCTO_PAYLOAD);

            const res = await request(app)
                .delete(`/api/productos/${producto._id}`)
                .set('Authorization', `Bearer ${tokenAdmin}`);

            expect(res.status).toBe(200);
            expect(res.body.status).toBe('success');
            expect(await Product.findById(producto._id)).toBeNull();
        });

        it('POST /api/categorias permite crear categoría a ADMIN (201)', async () => {
            const res = await request(app)
                .post('/api/categorias')
                .set('Authorization', `Bearer ${tokenAdmin}`)
                .send({ nombre: 'Bibliotecas' });

            expect(res.status).toBe(201);
            expect(res.body.status).toBe('success');
            expect(res.body.data.nombre).toBe('Bibliotecas');
        });

        it('DELETE /api/categorias/:id permite eliminar categoría a ADMIN (200)', async () => {
            const categoria = await Category.create({ nombre: 'Butacas' });

            const res = await request(app)
                .delete(`/api/categorias/${categoria._id}`)
                .set('Authorization', `Bearer ${tokenAdmin}`);

            expect(res.status).toBe(200);
            expect(res.body.status).toBe('success');
            expect(await Category.findById(categoria._id)).toBeNull();
        });

        it('POST /api/uploads/productos permite subir imagen a ADMIN (201)', async () => {
            const res = await request(app)
                .post('/api/uploads/productos')
                .set('Authorization', `Bearer ${tokenAdmin}`)
                .attach('imagen', PNG_VALIDO, {
                    filename: 'prueba.png',
                    contentType: 'image/png',
                });

            expect(res.status).toBe(201);
            expect(res.body.status).toBe('success');
            expect(res.body.data.imagenUrl).toBe(
                'https://res.cloudinary.com/demo/image/upload/test.webp'
            );
            expect(subirACloudinary).toHaveBeenCalledTimes(1);
        });
    });
});
