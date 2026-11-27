const ResultadoBD = require('../models/ResultadoBD')
const { hayBaseDatos } = require('../utils/baseDatos')

/*
 * Objetivo: Guardar en la base de datos el resultado de una partida
 * Entrada: Instancia de Resultado
 * Salida: Promesa con el documento guardado, o null si no hay base de datos o falló
 * Restricciones: Si falla, solo se muestra el error en la consola; el juego no se detiene
 */
async function guardarResultado(resultado) {
    if (!hayBaseDatos()) {
        return null
    }

    try {
        const documento = await ResultadoBD.create({ ...resultado })
        return documento.toObject()
    } catch (error) {
        console.error('No se pudo guardar el resultado de la partida:', error.message)
        return null
    }
}

module.exports = {
    guardarResultado,
}