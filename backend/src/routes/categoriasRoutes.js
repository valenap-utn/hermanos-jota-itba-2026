const express = require('express');
const { autenticarUsuario, requerirRol } = require('../middlewares/authMiddleware');
const { ROL } = require('../models/User');
const {
    obtenerCategorias,
    crearCategoria,
    eliminarCategoria,
} = require('../controllers/categoriasController');

const router = express.Router();

router.get('/', obtenerCategorias);
router.post('/', autenticarUsuario, requerirRol(ROL.ADMIN), crearCategoria);
router.delete('/:id', autenticarUsuario, requerirRol(ROL.ADMIN), eliminarCategoria);

module.exports = router;
