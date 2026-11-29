const express = require('express');
const { autenticarUsuario, requerirRol } = require('../middlewares/authMiddleware');
const { ROL } = require('../models/User');
const {
  crearPedido,
  listarPedidosUsuario,
  listarTodosLosPedidos,
  obtenerPedidoPorId
} = require('../controllers/pedidosController');

const router = express.Router();

// Todas las rutas de pedidos requieren autenticación previa
router.use(autenticarUsuario);

router.post('/', crearPedido);
router.get('/', listarPedidosUsuario);
router.get('/admin', requerirRol(ROL.ADMIN), listarTodosLosPedidos);
router.get('/:id', obtenerPedidoPorId);

module.exports = router;
