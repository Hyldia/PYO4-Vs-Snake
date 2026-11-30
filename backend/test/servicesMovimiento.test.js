const test = require('node:test')
const assert = require('node:assert/strict')
const config = require('../src/utils/configuracion')
const { actualizarPartida, buscarPartida } = require('../src/utils/partidasActivas')
const { Serpiente } = require('../src/utils/serpiente')
const { autenticarNickname, desconectarNickname } = require('../src/services/servicesAutenticacion')
const { reponerAlimentos } = require('../src/services/servicesElementosJuego')
const { crearPartida, eliminarPartida, unirsePartida } = require('../src/services/servicesPartidas')
const { cambiarDireccion, desconexionJugadores, entrarAlTablero, iniciarPartida } = require('../src/services/servicesJuego')

const intervalo = Math.round(1000 / config.movimientosPorSegundo)

function prepararPartida(t, tipoJuego, valorModo) {
    const anfitrion = `Host-${tipoJuego}`
    const invitado = `Invitado-${tipoJuego}`
    autenticarNickname(anfitrion)
    const partida = crearPartida({
        anfitrion,
        nombrePartida: 'Prueba movimiento',
        cantidadJugadores: 2,
        tipoJuego,
        valorModo,
        tematica: 'clasica',
        color: config.colores[0],
    })
    t.after(() => {
        desconexionJugadores(invitado)
        if (buscarPartida(partida.codigo)) {
            eliminarPartida(partida.codigo, anfitrion)
        }
        desconectarNickname(anfitrion)
    })
    unirsePartida(partida.codigo, invitado, config.colores[1])
    return { partida, anfitrion, invitado }
}

async function esperarHasta(condicion) {
    const limite = Date.now() + 3000
    while (!condicion()) {
        if (Date.now() >= limite) {
            throw new Error('No se produjo el cambio esperado en la partida.')
        }
        await new Promise((resolve) => setTimeout(resolve, 20))
    }
}

test('mueve la serpiente, repone comida y finaliza al alcanzar la longitud', async (t) => {
    const { partida, anfitrion, invitado } = prepararPartida(t, 'longitud', 3)
    assert.throws(() => cambiarDireccion(partida.codigo, anfitrion, 'right'), /no está en juego/)
    entrarAlTablero(partida.codigo, anfitrion)
    await iniciarPartida(partida.codigo, invitado)

    const estado = buscarPartida(partida.codigo).estadoJuego
    const [serpiente, otra] = estado.serpientes
    serpiente.segmentos = [{ x: 5, y: 5, color: serpiente.color }]
    otra.segmentos = [{ x: 15, y: 15, color: otra.color }]
    estado.comida = [{ x: 6, y: 5 }]
    estado.venenos = []
    assert.throws(() => cambiarDireccion(partida.codigo, 'Desconocido', 'right'), /No perteneces/)
    assert.equal(cambiarDireccion(partida.codigo, anfitrion, 'invalida'), false)
    assert.equal(cambiarDireccion(partida.codigo, anfitrion.toUpperCase(), 'right'), true)

    await esperarHasta(() => serpiente.largo === 2)
    let actual = buscarPartida(partida.codigo)
    assert.equal(serpiente.cabeza.x, 6)
    assert.equal(actual.longitudes[anfitrion], 2)
    assert.equal(actual.estadoJuego.comida.length, 2)
    assert.equal(JSON.parse(JSON.stringify(serpiente)).largo, 2)
    assert.equal(cambiarDireccion(partida.codigo, anfitrion, 'left'), false)

    actual.estadoJuego.comida = [{ x: 7, y: 5 }]
    await esperarHasta(() => buscarPartida(partida.codigo).estado === 'finalizada')
    actual = buscarPartida(partida.codigo)
    assert.equal(actual.ganador, anfitrion)
    assert.equal(actual.longitudes[anfitrion], 3)
    const posicionFinal = { ...serpiente.cabeza }
    await new Promise((resolve) => setTimeout(resolve, intervalo + 100))
    assert.deepEqual(serpiente.cabeza, posicionFinal)
})

test('detiene el movimiento al desconectarse un jugador', async (t) => {
    const { partida, anfitrion, invitado } = prepararPartida(t, 'tiempo', 1)
    entrarAlTablero(partida.codigo, anfitrion)
    await iniciarPartida(partida.codigo, anfitrion)
    const serpiente = buscarPartida(partida.codigo).estadoJuego.serpientes[0]
    serpiente.segmentos = [{ x: 5, y: 5, color: serpiente.color }]
    assert.equal(cambiarDireccion(partida.codigo, anfitrion, 'right'), true)
    await esperarHasta(() => serpiente.cabeza.x === 6)
    desconexionJugadores(invitado)
    const posicion = { ...serpiente.cabeza }
    await new Promise((resolve) => setTimeout(resolve, intervalo + 100))
    const actual = buscarPartida(partida.codigo)
    assert.equal(actual.estado, 'esperando')
    assert.equal(actual.estadoJuego, null)
    assert.ok(actual.expiraPartida > Date.now())
    assert.deepEqual(serpiente.cabeza, posicion)
})

test('detiene el movimiento al terminar el tiempo y usa las longitudes actuales', async (t) => {
    const { partida, anfitrion } = prepararPartida(t, 'tiempo', 1)
    actualizarPartida(partida.codigo, { duracionSegundos: 1 })
    entrarAlTablero(partida.codigo, anfitrion)
    await iniciarPartida(partida.codigo, anfitrion)
    const estado = buscarPartida(partida.codigo).estadoJuego
    const [serpiente, otra] = estado.serpientes
    serpiente.segmentos = [{ x: 5, y: 5, color: serpiente.color }]
    otra.segmentos = [{ x: 15, y: 15, color: otra.color }]
    estado.comida = [{ x: 6, y: 5 }]
    estado.venenos = []
    cambiarDireccion(partida.codigo, anfitrion, 'right')
    await esperarHasta(() => serpiente.largo === 2)
    serpiente.penalizar(0)
    await esperarHasta(() => buscarPartida(partida.codigo).estado === 'finalizada')
    const actual = buscarPartida(partida.codigo)
    assert.equal(actual.ganador, anfitrion)
    assert.equal(actual.longitudes[anfitrion], 2)
    const posicionFinal = { ...serpiente.cabeza }
    await new Promise((resolve) => setTimeout(resolve, intervalo + 100))
    assert.deepEqual(serpiente.cabeza, posicionFinal)
})

test('no intenta reponer alimentos cuando el tablero está lleno', (t) => {
    const { partida, anfitrion, invitado } = prepararPartida(t, 'longitud', 3)
    const primera = new Serpiente(anfitrion, config.colores[0], { x: 0, y: 0 })
    primera.segmentos.push({ x: 0, y: 1, color: primera.color })
    const segunda = new Serpiente(invitado, config.colores[1], { x: 1, y: 0 })
    actualizarPartida(partida.codigo, {
        estado: 'jugando',
        estadoJuego: {
            tablero: { ancho: 2, alto: 2 },
            serpientes: [primera, segunda],
            comida: [{ x: 1, y: 1 }],
            venenos: [],
        },
    })
    assert.equal(reponerAlimentos(partida.codigo).comida.length, 1)
})
