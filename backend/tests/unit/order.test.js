const mongoose = require('mongoose');
const Order = require('../../src/models/Order');

describe('Modelo Order', () => {
  it('rechaza pedido sin usuario', async () => {
    const pedido = new Order({
      items: [
        {
          producto: new mongoose.Types.ObjectId(),
          nombre: 'Mesa Roble',
          precio: 15000,
          cantidad: 1,
          subtotal: 15000,
        },
      ],
      total: 15000,
    });

    await expect(pedido.validate()).rejects.toMatchObject({
      errors: {
        usuario: expect.any(Object),
      },
    });
  });

  it('rechaza pedido con lista de items vacía', async () => {
    const pedido = new Order({
      usuario: new mongoose.Types.ObjectId(),
      items: [],
      total: 0,
    });

    await expect(pedido.validate()).rejects.toMatchObject({
      errors: {
        items: expect.any(Object),
      },
    });
  });

  it('rechaza item con cantidad menor a 1 o precio negativo', async () => {
    const pedido = new Order({
      usuario: new mongoose.Types.ObjectId(),
      items: [
        {
          producto: new mongoose.Types.ObjectId(),
          nombre: 'Mesa',
          precio: -100,
          cantidad: 0,
          subtotal: 0,
        },
      ],
      total: 100,
    });

    await expect(pedido.validate()).rejects.toMatchObject({
      errors: {
        'items.0.precio': expect.any(Object),
        'items.0.cantidad': expect.any(Object),
      },
    });
  });

  it('rechaza item con cantidad decimal (no entera)', async () => {
    const pedido = new Order({
      usuario: new mongoose.Types.ObjectId(),
      items: [
        {
          producto: new mongoose.Types.ObjectId(),
          nombre: 'Mesa',
          precio: 1000,
          cantidad: 1.5,
          subtotal: 1500,
        },
      ],
      total: 1500,
    });

    await expect(pedido.validate()).rejects.toMatchObject({
      errors: {
        'items.0.cantidad': expect.any(Object),
      },
    });
  });

  it('redondea precio, subtotal y total a 2 decimales', async () => {
    const pedido = new Order({
      usuario: new mongoose.Types.ObjectId(),
      items: [
        {
          producto: new mongoose.Types.ObjectId(),
          nombre: 'Lámpara',
          precio: 19.996,
          cantidad: 3,
          subtotal: 59.988,
        },
      ],
      total: 0.1 + 0.2,
    });

    await expect(pedido.validate()).resolves.toBeUndefined();
    expect(pedido.items[0].precio).toBe(20);
    expect(pedido.items[0].subtotal).toBe(59.99);
    expect(pedido.total).toBe(0.3);
  });

  it('define índice compuesto { usuario: 1, createdAt: -1 }', () => {
    const indices = Order.schema.indexes().map(([campos]) => campos);
    expect(indices).toContainEqual({ usuario: 1, createdAt: -1 });
  });

  it('valida correctamente un pedido con datos válidos y aplica defaults', async () => {
    const pedido = new Order({
      usuario: new mongoose.Types.ObjectId(),
      items: [
        {
          producto: new mongoose.Types.ObjectId(),
          nombre: 'Silla Clásica',
          precio: 12000,
          cantidad: 2,
          subtotal: 24000,
        },
      ],
      total: 24000,
    });

    await expect(pedido.validate()).resolves.toBeUndefined();
    expect(pedido.estado).toBe('confirmado');
    expect(pedido.items).toHaveLength(1);
    expect(pedido.total).toBe(24000);
  });
});
