import { useEffect, useState, useRef} from 'react'
import Tablero from '../components/Tablero'
import Resultados from '../components/Resultados'
import { cambiarDireccion, entrarSala, iniciarJuego, salirSala, socket } from '../services/socket'
import {calcularSegundosRestantes, formatearTiempo,} from '../utils/tiempo'

// Tecla del navegador y la dirección que entiende la clase Serpiente del servidor
const DIRECCIONES = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
}

/*
 * Objetivo: Describir en texto el momento en que está la partida
 * Entrada: Partida actual
 * Salida: Texto para el panel del juego
 * Restricciones: Ninguna
 */
function textoEstado(partida) {
    if (partida.estado === 'en_tablero') {
        return 'Esperando que alguien presione la tecla U'
    }
    if (partida.estado === 'cuenta_regresiva') {
        return `Comienza en ${partida.cuentaRegresiva}...`
    }
    if (partida.estado === 'jugando') {
        return partida.tipoJuego === 'tiempo'
            ? `Tiempo restante: ${partida.tiempoRestante ?? '--'} s`
            : `Meta: largo ${partida.longitudObjetivo}`
    }
    return 'Partida finalizada'
}

/*
 * Objetivo: Mostrar el tablero de la partida y recibir las teclas del jugador
 * Entrada: Nickname del jugador, partida en la que entró y función para volver al inicio
 * Salida: Pantalla con el tablero, los jugadores con su color y el estado de la partida
 * Restricciones:
 *      - La tecla "u" solo arranca la cuenta cuando todos están en el tablero
 *      - Las flechas solo se envían mientras se está jugando
 */
function Juego({ jugador, partida: partidaInicial, onVolver, onVolverSala, onVerRanking }) {
    const [partida, setPartida] = useState(partidaInicial)
    const [estadoJuego, setEstadoJuego] = useState(null)
    const [cancelada, setCancelada] = useState(false)
    const [motivoCancelacion, setMotivoCancelacion] = useState(null)
    const [error, setError] = useState('')
    const tamano = 11 * partida.cantidadJugadores
    const serpientesPorNickname = new Map((estadoJuego?.serpientes || []).map((serpiente) => [serpiente.nickname, serpiente])) 
    const [ahora, setAhora] = useState(null)
    const [destellosComida, setDestellosComida] = useState({})
    const estadoAnteriorRef = useRef(null)
    const temporizadoresDestelloRef = useRef(new Map())

    useEffect(() => {
        const actualizarAhora = () => setAhora(Date.now())
        actualizarAhora()
        const intervalo = setInterval(actualizarAhora, 1000)
        return () => clearInterval(intervalo)
    }, [])
    const segundosRestantes = ahora === null ? null : calcularSegundosRestantes(partida.expiraPartida, ahora)

    // Al abrir la pantalla se entra a la sala de la partida para recibir sus cambios
    useEffect(() => {
        const codigo = partidaInicial.codigo
        const temporizadoresDestello = temporizadoresDestelloRef.current // Mapa de temporizadores del destello, para limpiarlos al salir

        /*
         * Objetivo: Guardar la versión más reciente de la partida
         * Entrada: Partida enviada por el servidor
         * Salida: No retorna valor; actualiza el estado
         * Restricciones: Solo acepta cambios de esta partida
         */
        function manejarActualizacion(partidaActualizada) {
            if (partidaActualizada.codigo !== codigo) {
                return
            }
            if (partidaActualizada.estado === 'esperando') {
                onVolverSala(partidaActualizada)
                return
            }
            setPartida(partidaActualizada)
        }

        /*
         * Objetivo: Mostrar el aviso cuando la partida deja de existir
         * Entrada: Código de la partida eliminada
         * Salida: No retorna valor; marca la partida como cancelada
         * Restricciones: Solo reacciona si el código es el de esta partida
         */
        function manejarEliminacion(datos) {
            if (datos.codigo === codigo) {
                setMotivoCancelacion(datos.motivo)
                setCancelada(true)
            }
        }

        
        /*
        * Objetivo: Actualizar el estado visual del tablero y detectar cuando una serpiente consume un alimento para mostrar un efecto temporal de destello
        * Entrada: Estado del juego recibido desde el servidor
        * Salida:
                - No retorna ningún valor
                - Actualiza el tablero y los efectos visuales de comida consumida
        * Restricciones:
                - Solo procesa estados correspondientes a la partida actual
                - Los efectos visuales desaparecen automáticamente después de un corto tiempo
                - Si llega un nuevo destello para la misma serpiente, reemplaza al anterior
        */
        function manejarEstadoJuego(estado) {
            if (estado.codigo !== codigo) {
                return 
            }
            const anterior = estadoAnteriorRef.current
            if (anterior){
                estado.serpientes.forEach((serpiente) => {
                    const serpienteAnterior = anterior.serpientes.find(
                        (anterior) => anterior.nickname === serpiente.nickname,
                    )
                    // Continúa únicamente si la serpiente acaba de aumentar su contador de comida
                    if (!serpienteAnterior || serpiente.comida <= serpienteAnterior.comida) {
                        return
                    }
                    const cabeza = serpiente.segmentos[0]
                    const fruta = anterior.comida.find((item) => item.x === cabeza.x && item.y === cabeza.y,) // Busca el alimento que estaba en la posición donde la serpiente acaba de comer
                    // Información para mostrar el efecto visual de comida consumida
                    const destello = {
                        id: serpiente.comida,
                        x: cabeza.x,
                        y: cabeza.y,
                        color: fruta?.color || '#ff0000',
                    }
                    setDestellosComida((actuales) => ({...actuales, [serpiente.nickname]: destello,})) // Muestra temporalmente el efecto visual en la posición del alimento
                    const temporizador = setTimeout(() => {
                        setDestellosComida((actuales) => {
                            // Evita eliminar un efecto más reciente creado para la misma serpiente
                            if (actuales[serpiente.nickname]?.id !== destello.id) {
                                return actuales 
                            }
                            const siguientes = { ...actuales }
                            delete siguientes[serpiente.nickname]
                            return siguientes
                        })
                        temporizadoresDestelloRef.current.delete(serpiente.nickname) // Elimina la referencia al temporizador cuando el efecto termina
                    }, 400)
                    temporizadoresDestelloRef.current.set(serpiente.nickname, temporizador) // Guarda el temporizador para poder reemplazarlo si aparece otro efecto
                })
            }
            estadoAnteriorRef.current = estado
            setEstadoJuego(estado)
        }

        socket.on('partidaActualizada', manejarActualizacion)
        socket.on('partidaEliminada', manejarEliminacion)
        socket.on('estadoJuego', manejarEstadoJuego)
        entrarSala(codigo)
            .then(setPartida)
            .catch(() => setCancelada(true))

        // Al salir de la pantalla se dejan de escuchar los cambios
        return () => {
            socket.off('partidaActualizada', manejarActualizacion)
            socket.off('partidaEliminada', manejarEliminacion)
            socket.off('estadoJuego', manejarEstadoJuego)
            temporizadoresDestello.forEach((temporizador) => clearTimeout(temporizador))
            temporizadoresDestello.clear()
            salirSala(codigo)
        }
    }, [partidaInicial.codigo, onVolverSala])
    useEffect(() => {
        /*
         * Objetivo: Reaccionar a las teclas que presiona el jugador
         * Entrada: Evento del teclado
         * Salida: No retorna valor; avisa al servidor
         * Restricciones: Las demás teclas se ignoran
         */
        function manejarTecla(event) {
            if (event.key === 'u' || event.key === 'U') {
                if (partida.estado === 'en_tablero') {
                    iniciarJuego(partida.codigo).catch((errorInicio) => setError(errorInicio.message))
                }
                return
            }

            const direccion = DIRECCIONES[event.key]
            if (direccion) {
                event.preventDefault() // Evita que la página se desplace con las flechas
                if (partida.estado === 'jugando') {
                    cambiarDireccion(partida.codigo, direccion)
                        .catch((errorDireccion) => setError(errorDireccion.message))
                }
            }
        }

        window.addEventListener('keydown', manejarTecla)
        return () => window.removeEventListener('keydown', manejarTecla)
    }, [partida.codigo, partida.estado])

    // Aviso que se muestra si la partida expiró antes de presionar "u"
    if (cancelada) {
        return (
            <main className="contenedor">
                <section className="tarjeta tarjeta-sala">
                    <h1>Partida cancelada</h1>
                    <p>
                        {motivoCancelacion === 'tiempo_espera'
                            ? 'La partida se eliminó porque venció el tiempo de espera'
                            : 'La partida ya no existe o fue eliminada por el anfitrión'
                        }
                    </p>
                    <button className="boton-volver" type="button" onClick={onVolver}>
                        Volver al inicio
                    </button>
                </section>
            </main>
        )
    }
    if (partida.estado === 'finalizada' && partida.resultado) {
        return <Resultados resultado={partida.resultado} jugador={jugador} onVolver={onVolver} onVerRanking={onVerRanking}/>
    }

    return (
        <main className="pantalla-juego">
            <section className="zona-tablero">
                <Tablero
                    tamano={tamano}
                    serpientes={estadoJuego?.serpientes}
                    comida={estadoJuego?.comida}
                    venenos={estadoJuego?.venenos}
                    destellosComida={destellosComida}
                />

                {partida.estado === 'en_tablero' && (
                    <div className="aviso-tablero">
                        <p>Presiona la tecla <strong>U</strong> para iniciar</p>
                        <span>Después muévete con las flechas</span>
                    </div>
                )}
                {partida.estado === 'cuenta_regresiva' && (
                    <div className="aviso-tablero">
                        <strong className="numero-cuenta">{partida.cuentaRegresiva}</strong>
                    </div>
                )}
                {partida.estado === 'finalizada' && (
                    <div className="aviso-tablero">
                        <p>Partida finalizada</p>
                        <strong>{partida.ganador ? `Ganó ${partida.ganador}` : 'Empate'}</strong>
                    </div>
                )}
            </section>

            <aside className="panel-juego">
                <h1>{partida.nombrePartida}</h1>
                <p className="codigo-juego">Código {partida.codigo}</p>
                <p className="estado-juego">{textoEstado(partida)}</p>
                {partida.estado === 'en_tablero' && (
                    <p className="temporizador-espera">
                        Tiempo restante:
                        <strong>{formatearTiempo(segundosRestantes)}</strong>
                    </p>
                )}

                <h2>Jugadores</h2>
                <ul className="jugadores-juego">
                    {partida.jugadores.map((jugadorPartida) => {
                        const serpiente = serpientesPorNickname.get(jugadorPartida.nickname)
                        return (
                            <li key={jugadorPartida.nickname}>
                                <div className="nombre-jugador-juego">
                                    <span className="punto-color" style={{ backgroundColor: jugadorPartida.color }} />
                                    <span style={{ color: jugadorPartida.color }}>{jugadorPartida.nickname}</span>
                                    {jugadorPartida.nickname.toLowerCase() === jugador.toLowerCase() && (
                                        <span className="etiqueta-tu">(tú)</span>
                                    )}
                                </div>
                                <div className="contadores-jugador">
                                    <span>Largo <strong>{serpiente ? serpiente.largo : 1}</strong></span>
                                    <span>Comida <strong>{serpiente ? serpiente.comida : 0}</strong></span>
                                    <span>Veneno <strong>{serpiente ? serpiente.veneno : 0}</strong></span>
                                </div>
                            </li>
                        )
                    })}
                </ul>

                {error && <p className="error-autenticacion" role="alert">{error}</p>}

                {partida.estado === 'finalizada' && (
                    <button type="button" onClick={onVolver}>
                        Volver al inicio
                    </button>
                )}
            </aside>
        </main>
    )
}

export default Juego