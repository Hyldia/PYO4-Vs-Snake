const express = require('express')
const { listarRanking } = require('../controllers/controllerRanking')

const router = express.Router()

/*
 * Objetivo: Definir la ruta para consultar el ranking
 * Entrada: Solicitudes GET a /api/ranking
 * Salida: Delegación al controlador del ranking
 * Restricciones: Solo se consulta; los resultados se guardan al terminar cada partida
 */
router.get('/', listarRanking)

module.exports = router