import { useEffect, useState } from 'react'
import { obtenerRanking } from '../services/ranking'
const FILTROS = [
    { valor: 'todos', texto: 'Todos' },
    { valor: 'tiempo', texto: 'Tiempo' },
    { valor: 'longitud', texto: 'Largo' },
]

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
 * Objetivo: Convertir el tipo de juego en texto
 * Entrada: Tipo de juego de la partida
 * Salida: "Tiempo" o "Largo"
 * Restricciones: Ninguna
 */
function textoTipo(tipoJuego) {
    return tipoJuego === 'tiempo' ? 'Tiempo' : 'Largo'
}

/*
 * Objetivo: Mostrar quién ganó una partida del ranking
 * Entrada: Fila del ranking
 * Salida: Nickname del ganador, o "Empate" con los nombres de los empatados
 * Restricciones: Ninguna
 */
function textoGanador(fila) {
    if (fila.ganador) {
        return fila.ganador
    }
    if (fila.empatados.length > 0) {
        return `Empate (${fila.empatados.join(', ')})`
    }
    return 'Empate'
}

/*
 * Objetivo: Mostrar la fecha y hora en que terminó una partida
 * Entrada: Fecha guardada en la base de datos
 * Salida: Texto como "30 nov, 14:32", o "--" si la fecha no es válida
 * Restricciones: Usa la hora de la computadora del jugador
 */
function textoFecha(fecha) {
    const valor = new Date(fecha)
    if (Number.isNaN(valor.getTime())) {
        return '--'
    }
    const dia = valor.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' })
    const hora = valor.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit', hour12: false })
    return `${dia}, ${hora}`
}

/*
 * Objetivo: Quedarse solo con las partidas del tipo de juego elegido
 * Entrada: Filas del ranking y filtro elegido ('todos', 'tiempo' o 'longitud')
 * Salida: Lista con las filas que cumplen el filtro
 * Restricciones: Con 'todos' se devuelven todas las filas sin cambios
 */
function filtrarPorTipo(filas, filtro) {
    if (filtro === 'todos') {
        return filas
    }
    return filas.filter((fila) => fila.tipoJuego === filtro)
}

/*
 * Objetivo: Mostrar el ranking con los ganadores de las partidas anteriores
 * Entrada: Función para volver al inicio
 * Salida: Tabla con ganador, largo, temática, tipo, código y fecha de cada partida
 * Restricciones: Los datos vienen de la base de datos del servidor
 */
function Ranking({ onVolver }) {
    const [filas, setFilas] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [filtro, setFiltro] = useState('todos')

    // Al abrir la pantalla se pide el ranking al servidor
    useEffect(() => {
        obtenerRanking()
            .then(setFilas)
            .catch((errorRanking) => setError(errorRanking.message || 'No se pudo conectar con el servidor.'))
            .finally(() => setCargando(false))
    }, [])

    const filasVisibles = filtrarPorTipo(filas, filtro)

    return (
        <main className="contenedor">
            <section className="tarjeta tarjeta-ranking">
                <button className="boton-volver" type="button" onClick={onVolver}>
                    Volver
                </button>
                <h1>Ranking</h1>
                <p>Ganadores de las partidas terminadas.</p>

                {cargando && <p>Cargando...</p>}
                {error && <p className="error-autenticacion" role="alert">{error}</p>}
                {!cargando && !error && filas.length === 0 && <p>Todavía no hay partidas terminadas.</p>}

                {filas.length > 0 && (
                    <div className="filtros-ranking" role="group" aria-label="Filtrar por tipo de juego">
                        {FILTROS.map((opcion) => (
                            <button
                                key={opcion.valor}
                                type="button"
                                className={filtro === opcion.valor ? 'filtro activo' : 'filtro'}
                                onClick={() => setFiltro(opcion.valor)}
                            >
                                {opcion.texto}
                            </button>
                        ))}
                    </div>
                )}

                {filas.length > 0 && filasVisibles.length === 0 && <p>No hay partidas de este tipo.</p>}

                {filasVisibles.length > 0 && (
                    <div className="tabla-contenedor">
                        <table className="tabla-datos">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Ganador</th>
                                    <th>Largo</th>
                                    <th>Temática</th>
                                    <th>Tipo</th>
                                    <th>Partida</th>
                                    <th>Fecha</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filasVisibles.map((fila, indice) => (
                                    <tr key={`${fila.codigo}-${indice}`}>
                                        <td>{indice + 1}</td>
                                        <td>{textoGanador(fila)}</td>
                                        <td>{fila.largo}</td>
                                        <td>{textoTematica(fila.tematica)}</td>
                                        <td>{textoTipo(fila.tipoJuego)}</td>
                                        <td>{fila.codigo}</td>
                                        <td>{textoFecha(fila.fecha)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    )
}

export default Ranking