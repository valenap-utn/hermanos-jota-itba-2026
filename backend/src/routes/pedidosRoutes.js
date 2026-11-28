const express = require('express');
const { autenticarUsuario } = require('../middlewares/authMiddleware');
const {
  crearPedido,
  listarPedidosUsuario,
  obtenerPedidoPorId
} = require('../controllers/pedidosController');

const router = express.Router();

// Todas las rutas de pedidos requieren autenticación previa
router.use(autenticarUsuario);

router.post('/', crearPedido);
router.get('/', listarPedidosUsuario);
router.get('/:id', obtenerPedidoPorId);

module.exports = router;
