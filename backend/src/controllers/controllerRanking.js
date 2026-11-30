const { obtenerRanking } = require('../services/serviceResultados')

/*
 * Objetivo: Responder con el ranking de ganadores
 * Entrada: Solicitud HTTP GET
 * Salida: Código 200 con la lista del ranking, o 500 si la base de datos falla
 * Restricciones: Ninguna
 */
async function listarRanking(req, res) {
    try {
        return res.status(200).json(await obtenerRanking())
    } catch (error) {
        console.error('No se pudo consultar el ranking:', error.message)
        return res.status(500).json({ error: 'No se pudo consultar el ranking.' }) // 500 significa que falló el servidor
    }
}

module.exports = {
    listarRanking,
}