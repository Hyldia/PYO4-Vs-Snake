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
 * Objetivo: Mostrar las estadísticas de una partida terminada
 * Entrada: Resultado enviado por el servidor, nickname del jugador y función para volver al inicio
 * Salida: Pantalla con el ganador, los datos de la partida y la tabla de jugadores
 * Restricciones: Los jugadores ya vienen ordenados por largo, de mayor a menor
 */
function Resultados({ resultado, jugador, onVolver }) {
    return (
        <main className="contenedor">
            <section className="tarjeta tarjeta-resultados">
                <h1>Partida finalizada</h1>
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
                            {resultado.jugadores.map((jugadorFinal, indice) => (
                                <tr key={jugadorFinal.nickname}>
                                    <td>{indice + 1}</td>
                                    <td>
                                        <span className="jugador-unido">
                                            <span className="punto-color" style={{ backgroundColor: jugadorFinal.color }} />
                                            {jugadorFinal.nickname}
                                            {jugadorFinal.nickname.toLowerCase() === jugador.toLowerCase() && (
                                                <span className="etiqueta-tu">(tú)</span>
                                            )}
                                        </span>
                                    </td>
                                    <td>{jugadorFinal.largo}</td>
                                    <td>{jugadorFinal.comida}</td>
                                    <td>{jugadorFinal.veneno}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <button type="button" onClick={onVolver}>
                    Volver al inicio
                </button>
            </section>
        </main>
    )
}

export default Resultados