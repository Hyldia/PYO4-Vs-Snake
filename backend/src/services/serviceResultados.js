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
/*
 * Objetivo: Convertir un resultado guardado en una fila del ranking
 * Entrada: Documento del resultado
 * Salida: Objeto con código, nombre de la partida, ganador, empatados, largo, temática, tipo y fecha
 * Restricciones: Si hubo empate, ganador es null y empatados tiene los nicknames que llegaron al largo mayor
 */
function aFilaRanking(documento) {
    let empatados = []
    if (documento.empate) {
        empatados = (documento.jugadores || [])
            .filter((jugador) => jugador.largo === documento.largoGanador)
            .map((jugador) => jugador.nickname)
    }

    return {
        codigo: documento.codigo,
        nombrePartida: documento.nombrePartida,
        ganador: documento.empate ? null : documento.ganador,
        empatados,
        largo: documento.largoGanador,
        tematica: documento.tematica,
        tipoJuego: documento.tipoJuego,
        fecha: documento.fecha,
    }
}

/*
 * Objetivo: Obtener el ranking con los ganadores de las partidas terminadas
 * Entrada: Cantidad máxima de partidas que se devuelven
 * Salida: Promesa con las filas del ranking, del largo mayor al menor y, si empatan, de la más reciente a la más antigua
 * Restricciones: Si no hay base de datos, devuelve una lista vacía
 */
async function obtenerRanking(limite = 50) {
    if (!hayBaseDatos()) {
        return []
    }

    const documentos = await ResultadoBD.find()
        .sort({ largoGanador: -1, fecha: -1 })
        .limit(limite)
        .lean()
    return documentos.map(aFilaRanking)
}

module.exports = {
    aFilaRanking,
    guardarResultado,
    obtenerRanking,
}