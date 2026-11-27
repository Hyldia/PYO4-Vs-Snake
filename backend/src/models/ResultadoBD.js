const mongoose = require('mongoose')

// Datos finales de un jugador dentro del resultado
const jugadorResultadoEsquema = new mongoose.Schema({
    nickname: { type: String, required: true },
    color: String,
    largo: { type: Number, default: 0 },
    comida: { type: Number, default: 0 },
    veneno: { type: Number, default: 0 },
}, { _id: false })

// Resultado de una partida terminada. lo usan las estadísticas y el ranking
const resultadoEsquema = new mongoose.Schema({
    codigo: { type: String, required: true },
    nombrePartida: String,
    tematica: String,
    tipoJuego: String,
    duracionSegundos: Number,
    longitudObjetivo: Number,
    ganador: { type: String, default: null },
    empate: { type: Boolean, default: false },
    largoGanador: { type: Number, default: 0 },
    jugadores: [jugadorResultadoEsquema],
    fecha: { type: Date, default: Date.now },
})

module.exports = mongoose.model('Resultado', resultadoEsquema)