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
