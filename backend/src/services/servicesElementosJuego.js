const config = require('../utils/configuracion')
const {actualizarPartida, buscarPartida,} = require('../utils/partidasActivas')
const {agregarAlimento, agregarVeneno, crearEstado, reubicarVenenos,} = require('../utils/logicaTablero')
const temporizadoresElementos = new Map()

/*
 * Objetivo: Obtener una partida especifica con el codigo identificador
 * Entrada: Codigo unico asociado a la partida
 * Salida: Objeto con la información de la partida encontrada
 * Restricciones:
        - La partida debe existir dentro de las partidas activas.}
        - Si el código no existe, se genera un error
 */
function obtenerPartida(codigo) {
    const partida = buscarPartida(codigo)
    if (!partida){
        throw new Error(`No se encontro la partida ${codigo}.`)
    }
    return partida
}

/*
 * Objetivo: Guardar o actualizar el estado actual del juego dentro de una partida
 * Entrada:
        - Codigo identificador de la partida
        - Estado actual del tablero, serpientes, alimentos y venenos
 * Salida: Objeto de la partida actualizado con el nuevo estado del juego
 * Restricciones: La partida debe existir y la actualización debe realizarse correctamente en memoria
 */
function guardarEstado(codigo, estadoJuego) {
    const partidaActualizada = actualizarPartida(codigo, { estadoJuego })
    if (! partidaActualizada) {
        throw new Error(`No se pudo actualizar el estado de la partida ${codigo}`)
    }
    return partidaActualizada
}

/*
 * Objetivo: Verifica que la partida siga activa, si lo esta ejecuta la tarea relacionada con los elementos del juego y si no esta activa, detiene los procesos automáticos
 * Entrada:
        - Codigo identificador de la partida
        - Función tarea que contiene la logica a ejecutar periódicamente
 * Salida: No retorna ningun valor
 * Restricciones:
        - La partida debe existir
        - La partida debe encontrarse en estado "jugando"
        - Si ocurre un error, se detienen automáticamente los procesos asociados
 */
function verificarYEjecutarTarea(codigo, tarea) {
    try {
        const partida = buscarPartida(codigo)
        if (!partida || partida.estado !== 'jugando') {
            detenerElementos(codigo)
            return
        }
        tarea(partida)
    } catch (error) {
        console.error(`Error al administrar los elementos de la partida ${codigo}:`, error)
        detenerElementos(codigo)
    }
}

/*
 * Objetivo: Generar un nuevo alimento para el modo Fruit Mix asignándole un color que no se este usando actualmente
 * Entrada:
        - Estado actual del tablero
        - Información de la partida
 * Salida: Estado actualizado con el nuevo alimento agregado
 * Restricciones:
        - En modo Fruit Mix no se repiten colores mientras existan colores disponibles en la configuración
        - Si la partida no utiliza Fruit Mix, se genera un alimento normal.
 */
function agregarColoresAlimento(estadoJuego, partida) {
    if (partida.tematica !== 'fruit-mix') {
        return agregarAlimento(estadoJuego)
    }
    const coloresUsados = new Set(estadoJuego.comida.map((alimento) => alimento.color).filter(Boolean),) // Obtiene los colores que ya se estan uasndo por los alimentos existentes
    const coloresDisponibles = config.coloresAlimentos.filter((color) => !coloresUsados.has(color),) // Calcula los colores que no se han asignados a ningún alimento
    if (coloresDisponibles.length === 0) {
        throw new Error('No hay colores disponibles para generar otro alimento de fruit-mix')
    }
    const indice = Math.floor(Math.random() * coloresDisponibles.length) // Selecciona aleatoriamente uno de los colores disponibles
    const color = coloresDisponibles[indice]
    return agregarAlimento(estadoJuego, Math.random, color)
}

/*
 * Objetivo: Iniciar la administración automática de alimentos y venenos durante una partida en curso.
 * Entrada: Codigo: Código de la partida
 * Salida: Partida actualizada con el estado inicial del juego
 * Restricciones:
        - La partida debe existir
        - La partida debe encontrarse en estado "jugando"
        - Los temporizadores anteriores de la partida son eliminados antes de iniciar nuevos
 */
function iniciarElementos(codigo) {
    detenerElementos(codigo)
    const partida = obtenerPartida(codigo)
    if (partida.estado !== 'jugando') {
        throw new Error('Los elementos solo se pueden iniciar cuando se esta jugando la partida')
    }
    const cantidadJugadores = partida.jugadores.length
    let estadoJuego = crearEstado(partida.jugadores)
    while (estadoJuego.comida.length < cantidadJugadores) { // Genera los alimentos hasta tenr uno por jugador
        estadoJuego = agregarColoresAlimento(estadoJuego, partida)
    }
    guardarEstado(codigo, estadoJuego)

    const tiempoAparicion = setInterval(() => {
        verificarYEjecutarTarea(codigo, (partidaActual) => { // Verifica que la partida siga activa antes de ejecuta
            const estadoActual = partidaActual.estadoJuego
            if (!estadoActual) {
                throw new Error('La partida no esta en juego')
            }
            const objetivoActual = Math.min(config.maximoVenenos, Math.max(partidaActual.jugadores.length - 1, 0),) // Recalcula la cantidad maxima de venenos por si llega a cambiar la cantidad de jugadores
            if (estadoActual.venenos.length >= objetivoActual) {
                return
            }
            guardarEstado(codigo, agregarVeneno(estadoActual))
        })
    }, config.segundosAparicionVeneno * 1000) // Ejecuta periódicamente la generación de venenos 

    const tiempoReubicacion = setInterval(() => {
        verificarYEjecutarTarea(codigo, (partidaActual) => {
            const estadoActual = partidaActual.estadoJuego
            if (!estadoActual){
                throw new Error('La partida no esta en juego')
            }
            if (estadoActual.venenos.length === 0) {
                return
            }
            guardarEstado(codigo, reubicarVenenos(estadoActual))
        })
    },  config.segundosCambioVeneno * 1000)
    ; [tiempoAparicion, tiempoReubicacion].forEach((temporizador) => { // Recorre todos los temporizadores creados para configurarlos
        if (typeof temporizador.unref === 'function') { // Finaliza la ejecución aun cuanod el temporizador siga registrado
            temporizador.unref()
        }
    })
    temporizadoresElementos.set(codigo, [tiempoAparicion, tiempoReubicacion,]) // Guarda las referencias de los temporizadores para poder detenerlos cuando se termmine la partida
    return buscarPartida(codigo)
}

/*
 * Objetivo: Reponer automáticamente los alimentos faltantes del tablero
 * Entrada: Codigo identificador de la partida
 * Salida: Estado actualizado del juego con la cantidad necesaria de alimentos
 * Restricciones:
        - La partida debe encontrarse en juego
        - Se intenta mantener un alimento por jugador, hasta llenar las celdas disponibles
        - Los alimentos nuevos deben colocarse en posiciones libres
 */
function reponerAlimentos(codigo) {
    const partida = obtenerPartida(codigo)
    if (!partida.estadoJuego) {
        throw new Error('La partida no esta en juego')
    }
    let estadoJuego = partida.estadoJuego
    const ocupadas = new Set()
    estadoJuego.serpientes.forEach((serpiente) => {
        serpiente.segmentos.forEach(({ x, y }) => ocupadas.add(`${x},${y}`))
    })
    estadoJuego.comida.concat(estadoJuego.venenos).forEach(({ x, y }) => ocupadas.add(`${x},${y}`))
    const celdasLibres = estadoJuego.tablero.ancho * estadoJuego.tablero.alto - ocupadas.size
    const cantidadObjetivo = Math.min(partida.jugadores.length, estadoJuego.comida.length + celdasLibres)
    // Genera nuevos alimentos hasta alcanzar la cantidad objetivo
    while (estadoJuego.comida.length < cantidadObjetivo) {
        estadoJuego = agregarColoresAlimento(estadoJuego, partida)
    }
    // Solo guarda el estado si se agregaron alimentos nuevos
    if (estadoJuego !== partida.estadoJuego) {
        guardarEstado(codigo, estadoJuego)
    }
    return estadoJuego
}

/*
 * Objetivo: Detener los procesos automáticos de los elementos de una partida, como la aparición y reubicación de venenos
 * Entrada: Codigo identificador de la partida
 * Salida: No retorna ningún valor.
 * Restricciones: Solo actúa si existen temporizadores registrados para la partida.
 */
function detenerElementos(codigo) {
    const temporizadores = temporizadoresElementos.get(codigo) // Obtiene todos los temporizadores asociados a la partida
    if (!temporizadores) {
        return
    }
    temporizadores.forEach((temporizador) => clearInterval(temporizador)) // Detiene cada temporizador para evitar que sigan ejecutándose tareas automaticas
    temporizadoresElementos.delete(codigo) // Elimina el registro de temporizadores de la partida
}

// Exporta las funciones públicas utilizadas para administrar alimentos y venenos durante la partida
module.exports = {
    detenerElementos,
    iniciarElementos,
    reponerAlimentos,
}
