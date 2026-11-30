const express = require('express');
const upload = require('../middlewares/uploadMiddleware');
const { autenticarUsuario, requerirRol } = require('../middlewares/authMiddleware');
const { ROL } = require('../models/User');
const {
  listarProductos,
  obtenerProductoPorId,
  crearProducto,
  actualizarProducto,
  eliminarProducto
} = require('../controllers/productosController');

const router = express.Router();

router.get('/', listarProductos);
router.get('/:id', obtenerProductoPorId);
router.post('/', autenticarUsuario, requerirRol(ROL.ADMIN), upload.single('imagen'), crearProducto);
router.put('/:id', autenticarUsuario, requerirRol(ROL.ADMIN), upload.single('imagen'), actualizarProducto);
router.delete('/:id', autenticarUsuario, requerirRol(ROL.ADMIN), eliminarProducto);

module.exports = router;
