/*
 * Objetivo: Representar el resultado final de una partida
 * Entrada: Partida terminada, datos finales de cada jugador y nickname del ganador
 * Salida: Instancia de Resultado con los jugadores ordenados por largo
 * Restricciones: Si hubo empate, el ganador queda en null
 */
class Resultado {
    constructor(partida, jugadoresFinales, ganador = null) {
        this.codigo = partida.codigo
        this.nombrePartida = partida.nombrePartida
        this.tematica = partida.tematica
        this.tipoJuego = partida.tipoJuego
        this.duracionSegundos = partida.duracionSegundos
        this.longitudObjetivo = partida.longitudObjetivo
        this.jugadores = Resultado.ordenarPorLargo(jugadoresFinales)
        this.ganador = ganador
        this.empate = ganador === null
        this.largoGanador = this.calcularLargoGanador()
        this.fecha = new Date()
    }

    /*
     * Objetivo: Ordenar a los jugadores por su largo final, de mayor a menor
     * Entrada: Lista de jugadores con nickname, color, largo, comida y veneno
     * Salida: Nueva lista ordenada; los valores que faltan quedan en 0
     * Restricciones: No modifica la lista original
     */
    static ordenarPorLargo(jugadoresFinales) {
        return jugadoresFinales
            .map((jugador) => ({
                nickname: jugador.nickname,
                color: jugador.color,
                largo: Number(jugador.largo) || 0,
                comida: Number(jugador.comida) || 0,
                veneno: Number(jugador.veneno) || 0,
            }))
            .sort((a, b) => b.largo - a.largo)
    }

    /*
     * Objetivo: Obtener el largo con el que se ganó la partida
     * Entrada: No recibe parámetros
     * Salida: Largo del ganador; si hubo empate, el largo de los empatados
     * Restricciones: Si no hay jugadores, devuelve 0
     */
    calcularLargoGanador() {
        const datosGanador = this.jugadores.find((jugador) => jugador.nickname === this.ganador)
        if (datosGanador) {
            return datosGanador.largo
        }
        if (this.jugadores.length > 0) {
            return this.jugadores[0].largo
        }
        return 0
    }
}

module.exports = Resultado