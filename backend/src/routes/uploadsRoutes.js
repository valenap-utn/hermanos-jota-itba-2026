const express = require('express');
const upload = require('../middlewares/uploadMiddleware');
const { autenticarUsuario, requerirRol } = require('../middlewares/authMiddleware');
const { ROL } = require('../models/User');
const {subirImagenProducto} = require('../controllers/uploadsController');

const router = express.Router();

router.post(
    '/productos',
    autenticarUsuario,
    requerirRol(ROL.ADMIN),
    upload.single('imagen'),
    subirImagenProducto
);

module.exports = router;
