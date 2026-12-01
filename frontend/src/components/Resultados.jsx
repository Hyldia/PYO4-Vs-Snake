// Clase de la medalla según el lugar
const MEDALLAS = { 1: 'oro', 2: 'plata', 3: 'bronce' }

/*
 * Objetivo: Convertir la temática guardada en texto
 * Entrada: Temática de la partida
 * Salida: Nombre de la temática para mostrar
 * Restricciones: Ninguna
 */
function textoTematica(tematica) {
    return tematica === 'fruit-mix' ? 'Fruit Mix' : 'Clásica'
}

/*
 * Objetivo: Describir el modo de juego de la partida
 * Entrada: Resultado de la partida
 * Salida: Texto como "Tiempo (3 min)" o "Largo (meta 10)"
 * Restricciones: Ninguna
 */
function textoModo(resultado) {
    if (resultado.tipoJuego === 'tiempo') {
        return `Tiempo (${Math.round((resultado.duracionSegundos || 0) / 60)} min)`
    }
    return `Largo (meta ${resultado.longitudObjetivo})`
}

/*
 * Objetivo: Saber si un nickname es el del jugador que está viendo la pantalla
 * Entrada: Nickname de la tabla y nickname del jugador
 * Salida: true si son el mismo, sin importar mayúsculas
 * Restricciones: Ninguna
 */
function esJugador(nickname, jugador) {
    return nickname.toLowerCase() === jugador.toLowerCase()
}

/*
 * Objetivo: Calcular en qué lugar quedó un jugador según su largo final
 * Entrada: Lista de jugadores del resultado y largo del jugador
 * Salida: Número del lugar, empezando en 1
 * Restricciones: Si dos jugadores tienen el mismo largo, quedan en el mismo lugar
 */
function calcularLugar(jugadores, largo) {
    return 1 + jugadores.filter((otro) => otro.largo > largo).length
}

/*
 * Objetivo: Armar el mensaje con el resultado del jugador que está viendo la pantalla
 * Entrada: Resultado de la partida y nickname del jugador
 * Salida: Objeto con el texto y el tipo (gano, empato o perdio), o null si el jugador no aparece
 * Restricciones: El empate solo se indica si el jugador quedó en el primer lugar
 */
function miResultado(resultado, jugador) {
    const yo = resultado.jugadores.find((jugadorFinal) => esJugador(jugadorFinal.nickname, jugador))
    if (!yo) {
        return null
    }
    if (resultado.ganador && esJugador(resultado.ganador, jugador)) {
        return { texto: '¡Ganaste!', tipo: 'gano' }
    }
    const lugar = calcularLugar(resultado.jugadores, yo.largo)
    if (resultado.empate && lugar === 1) {
        return { texto: 'Empataste en el primer lugar', tipo: 'empato' }
    }
    return { texto: `Quedaste en el lugar ${lugar} de ${resultado.jugadores.length}`, tipo: 'perdio' }
}

/*
 * Objetivo: Mostrar las estadísticas de una partida terminada
 * Entrada: Resultado enviado por el servidor, nickname del jugador y función para volver al inicio
 * Salida: Pantalla con el mensaje del jugador, el ganador, los datos de la partida y la tabla de jugadores
 * Restricciones: Los jugadores ya vienen ordenados por largo; los empatados comparten lugar y medalla
 */
function Resultados({ resultado, jugador, onVolver, onVerRanking }) {
    const mio = miResultado(resultado, jugador)

    return (
        <main className="contenedor">
            <section className="tarjeta tarjeta-resultados">
                <h1>Partida finalizada</h1>
                {mio && <p className={`mi-resultado ${mio.tipo}`}>{mio.texto}</p>}
                <p className="ganador-resultados">
                    {resultado.ganador
                        ? <>Ganó <strong>{resultado.ganador}</strong> con largo {resultado.largoGanador}</>
                        : <>Empate con largo {resultado.largoGanador}</>}
                </p>

                <div className="datos-resultados">
                    <span>Partida <strong>{resultado.nombrePartida}</strong></span>
                    <span>Código <strong>{resultado.codigo}</strong></span>
                    <span>Temática <strong>{textoTematica(resultado.tematica)}</strong></span>
                    <span>Modo <strong>{textoModo(resultado)}</strong></span>
                </div>

                <div className="tabla-contenedor">
                    <table className="tabla-datos">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Jugador</th>
                                <th>Largo</th>
                                <th>Comida</th>
                                <th>Veneno</th>
                            </tr>
                        </thead>
                        <tbody>
                            {resultado.jugadores.map((jugadorFinal) => {
                                const lugar = calcularLugar(resultado.jugadores, jugadorFinal.largo)
                                const soyYo = esJugador(jugadorFinal.nickname, jugador)
                                return (
                                    <tr key={jugadorFinal.nickname} className={soyYo ? 'fila-mia' : undefined}>
                                        <td>
                                            <span className={`medalla ${MEDALLAS[lugar] || ''}`}>{lugar}</span>
                                        </td>
                                        <td>
                                            <span className="jugador-unido">
                                                <span className="punto-color" style={{ backgroundColor: jugadorFinal.color }} />
                                                {jugadorFinal.nickname}
                                                {soyYo && <span className="etiqueta-tu">(tú)</span>}
                                            </span>
                                        </td>
                                        <td>{jugadorFinal.largo}</td>
                                        <td>{jugadorFinal.comida}</td>
                                        <td>{jugadorFinal.veneno}</td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
                <div className="botones-resultados">
                    <button type="button" onClick={onVolver}>
                        Volver al inicio
                    </button>
                    <button type="button" className="boton-secundario" onClick={onVerRanking}>
                        Ver ranking
                    </button>
                </div>
            </section>
        </main>
    )
}

export default Resultados