const { requerirRol } = require('../../src/middlewares/authMiddleware');
const { ROL } = require('../../src/models/User');

describe('Middleware requerirRol', () => {
    describe('Validación de configuración (fail-fast)', () => {
        it('lanza error si no se especifica ningún rol', () => {
            expect(() => requerirRol()).toThrow(
                /requiere al menos un rol permitido/i
            );
        });

        it.each([
            ['rol en minúsculas', 'admin'],
            ['rol inexistente', 'SUPERADMIN'],
            ['cadena vacía', ''],
            ['valor nulo', null],
            ['número', 123],
        ])('lanza error si recibe un %s', (_, rolInvalido) => {
            expect(() => requerirRol(rolInvalido)).toThrow(
                /Rol no válido en requerirRol/i
            );
        });
    });

    describe('Autorización en tiempo de ejecución', () => {
        it('responde con 401 si req.usuario no está presente', () => {
            const middleware = requerirRol(ROL.ADMIN);
            const req = {};
            const res = {};
            const next = jest.fn();

            middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            const error = next.mock.calls[0][0];
            expect(error).toBeDefined();
            expect(error.statusCode).toBe(401);
        });

        it('responde con 403 si el usuario no tiene el rol requerido', () => {
            const middleware = requerirRol(ROL.ADMIN);
            const req = { usuario: { rol: ROL.CLIENTE } };
            const res = {};
            const next = jest.fn();

            middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            const error = next.mock.calls[0][0];
            expect(error).toBeDefined();
            expect(error.statusCode).toBe(403);
        });

        it('responde con 403 si req.usuario no posee rol definido', () => {
            const middleware = requerirRol(ROL.ADMIN);
            const req = { usuario: {} };
            const res = {};
            const next = jest.fn();

            middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            const error = next.mock.calls[0][0];
            expect(error).toBeDefined();
            expect(error.statusCode).toBe(403);
        });

        it('llama a next() sin error cuando el usuario tiene el rol requerido', () => {
            const middleware = requerirRol(ROL.ADMIN);
            const req = { usuario: { rol: ROL.ADMIN } };
            const res = {};
            const next = jest.fn();

            middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith();
        });

        it('permite acceso cuando el rol está incluido entre múltiples roles permitidos', () => {
            const middleware = requerirRol(ROL.ADMIN, ROL.CLIENTE);
            const req = { usuario: { rol: ROL.CLIENTE } };
            const res = {};
            const next = jest.fn();

            middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith();
        });
    });
});
