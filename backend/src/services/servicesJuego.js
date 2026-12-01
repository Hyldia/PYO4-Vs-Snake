const config = require('../utils/configuracion')
const {
    actualizarPartida,
    buscarPartida,
    obtenerPartidas,
} = require('../utils/partidasActivas')
const { cancelarExpiracion, programarExpiracion} = require('./servicesPartidas')
const {detenerElementos, iniciarElementos, reponerAlimentos} = require('./servicesElementosJuego')
const { tick } = require('../utils/logicaTablero')
const Resultado = require('../models/Resultado')
const { guardarResultado } = require('./serviceResultados')

const CUENTA_REGRESIVA_SEGUNDOS = config.cuentaRegresivaSegundos
const DURACION_JUEGO_SEGUNDOS = config.duracionPorDefectoSegundos
const LONGITUD_OBJETIVO = config.longitudObjetivoPorDefecto
const INTERVALO_MOVIMIENTO_MS = Math.round(1000 / config.movimientosPorSegundo)
const temporizadoresJuego = new Map()
const DURACION_AVISO_PERDIDA_MS = 500
const tiempoInmovil = new Map()
const tiempoPenalizacionPendiente = new Map()
const ESTADOS_JUEGO_ACTIVO = new Set(['en_tablero', 'cuenta_regresiva', 'jugando',])

/*
 * Objetivo: Representar un error ocurrido durante el control del juego.
 * Entrada: Mensaje descriptivo y codigo HTTP asociado.
 * Salida: Instancia de ErrorJuego con su codigo HTTP.
 * Restricciones: Se utiliza para respuestas esperadas de la API del juego.
 */
class ErrorJuego extends Error {
    constructor(mensaje, statusCode = 400) {
        super(mensaje)
        this.name = 'ErrorJuego'
        this.statusCode = statusCode
    }
}

/*
 * Objetivo: Buscar una partida existente antes de iniciar el juego.
 * Entrada: Codigo de la partida.
 * Salida: Copia de la partida encontrada.
 * Restricciones: La partida debe existir y no debe estar finalizada.
 */
function obtenerPartidaActiva(codigo) {
    const partida = buscarPartida(codigo)
    if (!partida) {
        throw new ErrorJuego('No se encontró la partida.', 404)
    }
    if (partida.estado === 'finalizada') {
        throw new ErrorJuego('La partida ya fue finalizada.', 409)
    }
    return partida
}

/*
 * Objetivo: Ejecutar la cuenta regresiva de inicio.
 * Entrada: Codigo de la partida y segundos opcionales.
 * Salida: Promesa que termina cuando la cuenta llega a cero.
 * Restricciones: Solo puede iniciarse una vez y el limite predeterminado es tres segundos.
 */
function iniciarCuentaRegresiva(codigo, segundos = CUENTA_REGRESIVA_SEGUNDOS) {
    const partida = obtenerPartidaActiva(codigo)
    let restante = Number.isInteger(segundos) && segundos >= 0
        ? segundos
        : CUENTA_REGRESIVA_SEGUNDOS

    actualizarPartida(codigo, { // La partida esta en la fase previa al inico del juego
        estado: 'cuenta_regresiva',
        cuentaRegresiva: restante,
        expiraPartida: null,
    })

    if (restante === 0) {
        actualizarPartida(codigo, {
            estado: 'jugando',
            cuentaRegresiva: 0,
        })
        return Promise.resolve(buscarPartida(codigo))
    }

    return new Promise((resolve) => { // Ejecuta la cuenta regresiva de forma asíncrona para no bloquear el servidor
        const temporizador = setInterval(() => { // Va reduciendo el contador
            restante -= 1
            const cambios = { cuentaRegresiva: Math.max(restante, 0) } // Evita que el contador pueda tener valores negativos

            if (restante <= 0) {
                clearInterval(temporizador)
                temporizadoresJuego.delete(`${codigo}:cuenta`)
                cambios.estado = 'jugando'
                cambios.cuentaRegresiva = 0
            }

            actualizarPartida(codigo, cambios)
            if (restante <= 0) {
                resolve(buscarPartida(codigo))
            }
        }, 1000)

        temporizadoresJuego.set(`${codigo}:cuenta`, temporizador)
    })
}

/*
 * Objetivo: Administrar el cronometro principal de una partida por tiempo.
 * Entrada: Codigo de la partida.
 * Salida: Estado actualizado de la partida.
 * Restricciones: Solo inicia el cronometro si el modo es tiempo y la partida esta jugando.
 */
function iniciarTemporizador(codigo) {
    const partida = obtenerPartidaActiva(codigo)
    if (partida.tipoJuego !== 'tiempo') {
        return partida
    }
    if (partida.estado !== 'jugando') {
        throw new ErrorJuego('La partida debe estar jugando para iniciar el cronometro.', 409)
    }
    // Comprueba si existe un cronometro para esa partido, si hay no crea uno nuevo
    const temporizadorAnterior = temporizadoresJuego.get(`${codigo}:juego`) 
    if (temporizadorAnterior) {
        clearInterval(temporizadorAnterior)
    }
    // Usa la uración personalizada de la partida o la duración predeterminada
    const duracion = Number.isInteger(partida.duracionSegundos) && partida.duracionSegundos > 0 
        ? partida.duracionSegundos
        : DURACION_JUEGO_SEGUNDOS

    actualizarPartida(codigo, { tiempoRestante: duracion })

    const temporizador = setInterval(() => {
        const actual = buscarPartida(codigo)
        if (!actual || actual.estado === 'finalizada') {
            clearInterval(temporizador)
            temporizadoresJuego.delete(`${codigo}:juego`)
            detenerElementos(codigo)
            return
        }

        const tiempoRestante = Math.max(actual.tiempoRestante - 1, 0)
        if (tiempoRestante > 0) {
            actualizarPartida(codigo, { tiempoRestante })
            return
        }

        clearInterval(temporizador)
        temporizadoresJuego.delete(`${codigo}:juego`)
        cancelarTemporizadores(codigo)
        const finalizada = actualizarPartida(codigo, {
            tiempoRestante: 0,
            estado: 'finalizada',
            ganador: determinarGanadorPorTiempo(actual),
        })
        registrarResultado(finalizada)
    }, 1000) // La actualización se ejecuta cada segundo para simular el cronómetro del juego


    if (typeof temporizador.unref === 'function') {
        temporizador.unref()
    }
    temporizadoresJuego.set(`${codigo}:juego`, temporizador) // Guarda la referencia del cronómetro para poder detenerlo despues
    return buscarPartida(codigo)
}

/*
 * Objetivo: Aplicar la dirección que pidió un jugador a su serpiente
 * Entrada: Código de la partida, nickname del jugador y dirección ('up', 'down', 'left', 'right')
 * Salida: true si la serpiente aceptó la dirección; false si se ignoró
 * Restricciones: La partida debe estar jugando, el jugador debe pertenecer a ella y
 *                su serpiente debe existir en el estado del juego
 */
function cambiarDireccion(codigo, nickname, direccion) {
    const partida = obtenerPartidaActiva(codigo)
    if (partida.estado !== 'jugando') {
        throw new ErrorJuego('La partida no está en juego.', 409)
    }
    const jugador = partida.buscarJugador(nickname)
    if (!jugador) {
        throw new ErrorJuego('No perteneces a esta partida.', 403)
    }
    const serpiente = partida.estadoJuego?.serpientes.find((s) => s.nickname === jugador.nickname)
    if (!serpiente) {
        throw new ErrorJuego('No se encontró tu serpiente.', 404)
    }
    const aceptada = serpiente.cambiarDireccion(direccion)
    if (aceptada) {
        actualizarPartida(codigo, { estadoJuego: partida.estadoJuego })
    }
    return aceptada
}

/*
 * Objetivo: Reanudar el movimiento de una serpiente después consumir un veneno
 * Entrada:
        - codigo: Código de la partida
        - nickname: Jugador cuya serpiente debe recuperar el movimiento
 * Salida: No retorna ningún valor.
 * Restricciones:
        - La partida debe seguir activa.
        - La serpiente debe encontrarse inmovilizada.
        - Solo puede existir un temporizador de reactivación por serpiente.
 */
function reanudarMovimiento(codigo, nickname) {
    const clave = `${codigo}:${nickname}`
    const temporizadorAnterior = tiempoInmovil.get(clave) // obtiene el temporizador anterior asociado a la inmovilización del jugador
    if (temporizadorAnterior) {
        clearTimeout(temporizadorAnterior) // Evita qeu existan varios temporizadores activos para la misma serpiente
    }
    const temporizador = setTimeout(() => {
        tiempoInmovil.delete(clave)
        const partida = buscarPartida(codigo)
        if (!partida || partida.estado !== 'jugando' || !partida.estadoJuego) {
            return
        }
        const serpiente = partida.estadoJuego.serpientes.find((item) => item.nickname === nickname,) // Busca la serpiente que debe recuperar el movimiento
        if (!serpiente || !serpiente.reanudar()) {
            return
        }
        actualizarPartida(codigo, { estadoJuego: partida.estadoJuego })
    }, config.segundosInmovilPorVeneno * 1000) // Tiempo de inmovilización de una serpiente despues del veneno
    if (typeof temporizador.unref === 'function') {
        temporizador.unref()
    }
    tiempoInmovil.set(clave, temporizador)
}

/*
 * Objetivo: Aplicar una penalización resaltada para que el jugador pueda ver los segmentos que va a perder antes de eliminarlos
 * Entrada:
        - Codigo de la partida
        - Información de la penalización aplicada a la serpiente
 * Salida: No retorna ningún valor
 * Restricciones:
        - La partida debe seguir en estado "jugando"
        - La serpiente debe existir en el estado actual del juego
        - Solo puede existir una penalización pendiente por jugador
 */
function programarPenalizacion(codigo, evento) {
    const clave = `${codigo}:${evento.nickname}`
    const temporizadorAnterior = tiempoPenalizacionPendiente.get(clave)

    if (temporizadorAnterior) {
        clearTimeout(temporizadorAnterior) // Evita que un jugador acumule varias penalizaciones pendientes
    }
    const temporizador = setTimeout(() => {
        tiempoPenalizacionPendiente.delete(clave) // Elimina el registro de la penalización una vez ejecutada
        const partida = buscarPartida(codigo)
        if (!partida || partida.estado !== 'jugando' || !partida.estadoJuego) {
            return
        }
        // Busca la serpiente afectada por la penalización
        const serpiente = partida.estadoJuego.serpientes.find(
            (item) => item.nickname === evento.nickname,
        )
        if (!serpiente) {
            return
        }
        serpiente.penalizar(evento.celdasPerdidas) // Elimina definitivamente los segmentos marcados
        if (evento.tipo === 'envenenada') { // El veneno además de reducir longitud deja inmóvil a la serpiente
            serpiente.inmovilizar()
        }
        const longitudes = {} // Recalcula la longitud actual de todas las serpientes para sincronizar las estadísticas de la partida
        partida.estadoJuego.serpientes.forEach((item) => {
            longitudes[item.nickname] = item.largo
        })
        actualizarPartida(codigo, {
            estadoJuego: partida.estadoJuego,
            longitudes,
        })
        // Programa la recuperación del movimiento después del castigo por veneno
        if (evento.tipo === 'envenenada') {
            reanudarMovimiento(codigo, evento.nickname)
        }
    }, DURACION_AVISO_PERDIDA_MS)

    if (typeof temporizador.unref === 'function') {
        temporizador.unref()
    }
    tiempoPenalizacionPendiente.set(clave, temporizador)
}

/*
 * Ejecuta el movimiento periódico y registra las longitudes de los jugadores.
 */
function iniciarMovimiento(codigo) {
    detenerMovimiento(codigo)
    const temporizador = setInterval(() => {
        const partida = buscarPartida(codigo)
        if (!partida || partida.estado !== 'jugando' || !partida.estadoJuego) {
            detenerMovimiento(codigo)
            return
        }

        const { estadoJuego } = partida
        const eventos = tick(estadoJuego, { celdasPerdidasPorChoque: config.celdasPerdidasPorChoque })
        const longitudes = {}
        estadoJuego.serpientes.forEach((serpiente) => {
            longitudes[serpiente.nickname] = serpiente.largo
        })
        actualizarPartida(codigo, { estadoJuego, longitudes })
        eventos.filter((evento) => evento.tipo === 'choque' || evento.tipo === 'envenenada') // Busca los eventos que dicen que una serpiente consumióoun veneno o chocó
                .forEach((evento) => programarPenalizacion(codigo, evento)) // Programa la reactivación del movimiento para cada serpiente afectada

        if (partida.tipoJuego === 'longitud') {
            const objetivo = partida.longitudObjetivo || LONGITUD_OBJETIVO
            const ganadoras = estadoJuego.serpientes.filter((serpiente) => serpiente.largo >= objetivo) // Todas las que llegaron a la meta en este movimiento
            if (ganadoras.length === 1) {
                validarVictoria(codigo, { nickname: ganadoras[0].nickname, longitud: ganadoras[0].largo }) 
                return
            }
            if (ganadoras.length > 1) {  
                finalizarEmpate(codigo) 
                return
            } 
        }
        if (eventos.some((evento) => evento.tipo === 'comio')) {
            reponerAlimentos(codigo)
        }
    }, INTERVALO_MOVIMIENTO_MS)

    if (typeof temporizador.unref === 'function') {
        temporizador.unref()
    }
    temporizadoresJuego.set(`${codigo}:movimiento`, temporizador)
}

function detenerMovimiento(codigo) {
    const temporizador = temporizadoresJuego.get(`${codigo}:movimiento`)
    if (temporizador) {
        clearInterval(temporizador)
        temporizadoresJuego.delete(`${codigo}:movimiento`)
    }
}
/*
 * Objetivo: Terminar la partida en empate cuando dos o más serpientes llegan a la meta en el mismo movimiento
 * Entrada: Código de la partida
 * Salida: Partida finalizada sin ganador
 * Restricciones: Solo la llama el motor del juego; ningún jugador la puede pedir
 */
function finalizarEmpate(codigo) {
    const finalizada = actualizarPartida(codigo, { estado: 'finalizada', ganador: null })
    cancelarTemporizadores(codigo)
    registrarResultado(finalizada)
    return finalizada
}

/*
 * Objetivo: Determinar el ganador por mayor longitud al finalizar el tiempo.
 * Entrada: Partida con las longitudes registradas por jugador.
 * Salida: Nickname ganador o null si hay empate.
 * Restricciones: Las longitudes no registradas se consideran cero.
 */
function determinarGanadorPorTiempo(partida) {
    const longitudes = partida.longitudes || {}
    let mayor = -1
    let ganador = null
    let empate = false

    partida.jugadores.forEach((jugador) => {
        const longitud = Number(longitudes[jugador.nickname]) || 0
        if (longitud > mayor) {
            mayor = longitud
            ganador = jugador.nickname
            empate = false
        } else if (longitud === mayor) {
            empate = true
        }
    })
    
    return empate ? null : ganador
}
/*
 * Objetivo: Armar y guardar el resultado de una partida que terminó
 * Entrada: Partida finalizada
 * Salida: Instancia de Resultado
 * Restricciones:
 *      - El largo, la comida y el veneno salen de las serpientes del motor del juego
 *      - Si no se encuentra la serpiente, el largo sale de partida.longitudes y los contadores quedan en 0
 */
function registrarResultado(partida) {
    const serpientes = partida.estadoJuego?.serpientes || []
    const jugadoresFinales = partida.jugadores.map((jugador) => {
        const serpiente = serpientes.find((item) => item.nickname === jugador.nickname)
        if (!serpiente) {
            return {
                nickname: jugador.nickname,
                color: jugador.color,
                largo: Number(partida.longitudes?.[jugador.nickname]) || 0,
                comida: 0,
                veneno: 0,
            }
        }
        return {
            nickname: jugador.nickname,
            color: jugador.color,
            largo: serpiente.largo,
            comida: serpiente.comidaConsumida,
            veneno: serpiente.venenoConsumido,
        }
    })
    const resultado = new Resultado(partida, jugadoresFinales, partida.ganador)
    actualizarPartida(partida.codigo, { resultado: { ...resultado } }) // Los jugadores reciben el resultado para la pantalla de estadísticas
    guardarResultado(resultado)
    return resultado
}

/*
 * Objetivo: Validar si un jugador gano por tiempo o por longitud.
 * Entrada: Codigo, nickname y longitud actual opcional.
 * Salida: Resultado con estado actual y ganador si existe.
 * Restricciones: Victoria por longitud requiere alcanzar la meta; por tiempo solo se valida al agotar el cronometro.
 */
function validarVictoria(codigo, datos = {}) {
    const partida = obtenerPartidaActiva(codigo)
    const nickname = typeof datos.nickname === 'string' ? datos.nickname.trim() : ''
    const longitud = Number(datos.longitud)

    if (nickname && Number.isFinite(longitud) && longitud >= 0) {
        const longitudes = {
            ...(partida.longitudes || {}),
            [nickname]: longitud,
        }
        actualizarPartida(codigo, { longitudes })
        partida.longitudes = longitudes
    }

    if (partida.tipoJuego === 'longitud') {
        const objetivo = Number.isInteger(partida.longitudObjetivo) && partida.longitudObjetivo > 0
            ? partida.longitudObjetivo
            : LONGITUD_OBJETIVO

        if (nickname && (Number(partida.longitudes?.[nickname]) || 0) >= objetivo) { 
            const finalizada = actualizarPartida(codigo, {
                estado: 'finalizada',
                ganador: nickname,
            })
            cancelarTemporizadores(codigo)
            registrarResultado(finalizada)
            return {
                victoria: true,
                ganador: nickname,
                partida: finalizada,
            }
        }
    }

    if (partida.tipoJuego === 'tiempo' && partida.tiempoRestante === 0) {
        const ganador = determinarGanadorPorTiempo(partida)
        const finalizada = actualizarPartida(codigo, {
            estado: 'finalizada',
            ganador,
        })
        cancelarTemporizadores(codigo)
        registrarResultado(finalizada)
        return {
            victoria: ganador !== null,
            ganador,
            empate: ganador === null,
            partida: finalizada,
        }
    }

    return {
        victoria: false,
        ganador: null,
        partida: buscarPartida(codigo),
    }
}

/*
 * Objetivo: Cancelar los temporizadores asociados a una partida.
 * Entrada: Codigo de la partida.
 * Salida: No retorna ningun valor.
 * Restricciones: Cancela la cuenta regresiva, el cronometro y el movimiento del juego.
 */
function cancelarTemporizadores(codigo) {
    [`${codigo}:cuenta`, `${codigo}:juego`, `${codigo}:movimiento`].forEach((clave) => {
        const temporizador = temporizadoresJuego.get(clave)
        if (temporizador) {
            clearInterval(temporizador)
            temporizadoresJuego.delete(clave)
        }
    })
    // Elimina los temporizadores asociados a la inmovilización de una serpiente
    const prefijo = `${codigo}:`
    for (const [clave, temporizador] of tiempoInmovil) {
        if (clave.startsWith(prefijo)) {
            clearTimeout(temporizador)
            tiempoInmovil.delete(clave)
        }
    }
    // Elimina los avisos pendientes de pérdida de segmentos
    for (const [clave, temporizador] of tiempoPenalizacionPendiente) {
        if (clave.startsWith(prefijo)) {
            clearTimeout(temporizador)
            tiempoPenalizacionPendiente.delete(clave)
        }
    }
    detenerElementos(codigo)    
}

/*
 * Objetivo: Regresar a la sala de espera una partida en juego cuando un jugador se desconecta
 * Entrada: Partida y nickname del jugador que se desconectó
 * Salida: No retorna ningún valor; la partida queda en espera sin ese jugador
 * Restricciones:
 *      - Si el que se desconectó era el anfitrión, el primer jugador que queda pasa a ser el anfitrión
 *      - La sala vuelve a tener su tiempo de espera completo
 */
function regresarPartidaAEspera(partida, nickname) {
    cancelarTemporizadores(partida.codigo)
    const eraAnfitrion = partida.esAnfitrion(nickname)
    partida.quitarJugador(nickname)
    let anfitrion = partida.anfitrion
    let avisoSala = `${nickname} se desconectó. Esperando a otro jugador.`
    if (eraAnfitrion && partida.jugadores.length > 0) {
        anfitrion = partida.jugadores[0].nickname // El primer jugador que queda pasa a ser el anfitrión
        avisoSala = `${nickname} (anfitrión) se desconectó. Ahora ${anfitrion} es el anfitrión.`
    }
    const expiraPartida = Date.now() + config.expiracionPartidaSegundos * 1000 //  Calcula el instante de expiración de la aprtida
    const cambios = {
        anfitrion,
        jugadores: partida.jugadores,
        estado: 'esperando',
        estadoJuego: null,
        cuentaRegresiva: 0,
        tiempoRestante: null,
        expiraPartida,
        ganador: null,
        longitudes: {},
        avisoSala,
    }
    const partidaActualizada = actualizarPartida(partida.codigo, cambios)
    if (!partidaActualizada) {
        throw new Error(`No se pudo regresar a espera la partida ${partida.codigo}.`)
    }
    cancelarExpiracion(partida.codigo)
    programarExpiracion(partida.codigo, expiraPartida)
}

/*
 * Objetivo: Atender la desconexión de un jugador en las partidas que están en juego
 * Entrada: Nickname del jugador que se desconectó
 * Salida: No retorna ningún valor
 * Restricciones: Solo afecta las partidas activas (en tablero, cuenta regresiva o jugando) donde estaba el jugador
 */
function desconexionJugadores(nickname) {
    const partidas = obtenerPartidas()
    for (const partida of partidas) {
        const jugadorParticipaba = Boolean(partida.buscarJugador(nickname))
        const juegoEstabaActivo = ESTADOS_JUEGO_ACTIVO.has(partida.estado)
        if (!jugadorParticipaba || !juegoEstabaActivo) {
            continue
        }
        regresarPartidaAEspera(partida, nickname)
    }
}

 /* Objetivo: Pasar la partida al tablero cuando el anfitrión presiona "Entrar"
 * Entrada: Código de la partida y nickname del jugador que presionó el botón
 * Salida: Partida actualizada en estado 'en_tablero'
 * Restricciones:
 *      - Solo el anfitrión de la partida puede entrar
 *      - La partida debe estar llena
 *      - Si ya se entró al tablero, no cambia nada
 */
function entrarAlTablero(codigo, nickname) {
    const partida = obtenerPartidaActiva(codigo)

    if (!partida.buscarJugador(nickname)) {
        throw new ErrorJuego('No eres jugador de esta partida.', 403)
    }
    if (!partida.esAnfitrion(nickname)) {
        throw new ErrorJuego('Solo el anfitrión puede entrar al tablero.', 403)
    }
    if (partida.estado !== 'esperando') {
        return partida // Ya se entró al tablero
    }
    if (!partida.estaLlena()) {
        throw new ErrorJuego('No hay suficientes jugadores para entrar al tablero.', 400)
    }
    return actualizarPartida(codigo, { estado: 'en_tablero' })
}
/*
 * Objetivo: Arrancar el juego cuando un jugador presiona la tecla "u"
 * Entrada: Código de la partida y nickname del jugador que presionó la tecla
 * Salida: Partida actualizada después de la cuenta regresiva
 * Restricciones:
 *      - Cualquier jugador de la partida puede presionar "u"
 *      - Solo funciona cuando todos ya están en el tablero
 *      - Si la cuenta ya empezó o el juego está en curso, se ignora
 */
async function iniciarPartida(codigo, nickname) { 
    const partida = obtenerPartidaActiva(codigo)

    if (!partida.buscarJugador(nickname)) { 
        throw new ErrorJuego('No eres jugador de esta partida.', 403)
    }
    if (partida.estado === 'cuenta_regresiva' || partida.estado === 'jugando') {
        return partida // Otro jugador ya presionó "u"
    }
    if (partida.estado !== 'en_tablero') {
        throw new ErrorJuego('Primero hay que entrar al tablero.', 409)
    }
    cancelarExpiracion(partida.codigo) // Cancela la expiración de la partida al iniciar el juego

    const iniciando = await iniciarCuentaRegresiva(codigo) // Aquí arranca el motor del juego
    iniciarElementos(codigo)
    iniciarMovimiento(codigo)
    if (iniciando.tipoJuego === 'tiempo') {
        iniciarTemporizador(codigo)
    }
    return buscarPartida(codigo)
}

module.exports = {
    ErrorJuego,
    cambiarDireccion,
    entrarAlTablero,
    iniciarPartida,
    desconexionJugadores,
    validarVictoria,
}