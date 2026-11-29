const mongoose = require('mongoose');
const redondearMoneda = require('../utils/redondearMoneda');

const orderItemSchema = new mongoose.Schema(
  {
    producto: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'El producto es obligatorio']
    },
    nombre: {
      type: String,
      required: [true, 'El nombre del producto es obligatorio'],
      trim: true
    },
    precio: {
      type: Number,
      required: [true, 'El precio unitario es obligatorio'],
      min: [0, 'El precio no puede ser negativo'],
      set: redondearMoneda
    },
    cantidad: {
      type: Number,
      required: [true, 'La cantidad es obligatoria'],
      min: [1, 'La cantidad mínima es 1'],
      validate: {
        validator: Number.isInteger,
        message: 'La cantidad debe ser un número entero'
      }
    },
    subtotal: {
      type: Number,
      required: [true, 'El subtotal del ítem es obligatorio'],
      min: [0, 'El subtotal no puede ser negativo'],
      set: redondearMoneda
    }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El usuario es obligatorio']
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: function (items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: 'El pedido debe contener al menos un producto'
      }
    },
    total: {
      type: Number,
      required: [true, 'El total es obligatorio'],
      min: [0, 'El total no puede ser negativo'],
      set: redondearMoneda
    },
    estado: {
      type: String,
      enum: ['pendiente', 'confirmado', 'enviado', 'entregado', 'cancelado'],
      default: 'confirmado'
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

orderSchema.index({ usuario: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ estado: 1, createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
