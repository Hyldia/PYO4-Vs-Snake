const test = require('node:test')
const assert = require('node:assert/strict')
const Resultado = require('../src/models/Resultado')

const partida = {
    codigo: '123456',
    nombrePartida: 'Prueba',
    tematica: 'clasica',
    tipoJuego: 'tiempo',
    duracionSegundos: 60,
    longitudObjetivo: 20,
}

test('ordena a los jugadores por largo de mayor a menor', () => {
    const resultado = new Resultado(partida, [
        { nickname: 'Ana', color: '#e53935', largo: 3, comida: 2, veneno: 0 },
        { nickname: 'Beto', color: '#1e88e5', largo: 7, comida: 6, veneno: 1 },
        { nickname: 'Caro', color: '#43a047', largo: 5, comida: 4, veneno: 0 },
    ], 'Beto')

    assert.deepEqual(resultado.jugadores.map((jugador) => jugador.nickname), ['Beto', 'Caro', 'Ana'])
    assert.equal(resultado.ganador, 'Beto')
    assert.equal(resultado.empate, false)
    assert.equal(resultado.largoGanador, 7)
    assert.equal(resultado.codigo, '123456')
    assert.equal(resultado.tematica, 'clasica')
})

test('marca empate cuando no hay ganador', () => {
    const resultado = new Resultado(partida, [
        { nickname: 'Ana', color: '#e53935', largo: 4 },
        { nickname: 'Beto', color: '#1e88e5', largo: 4 },
    ], null)

    assert.equal(resultado.ganador, null)
    assert.equal(resultado.empate, true)
    assert.equal(resultado.largoGanador, 4)
})

test('completa con 0 los datos que faltan y no cambia la lista original', () => {
    const jugadoresFinales = [{ nickname: 'Ana', color: '#e53935' }]
    const resultado = new Resultado(partida, jugadoresFinales)

    assert.deepEqual(resultado.jugadores[0], { nickname: 'Ana', color: '#e53935', largo: 0, comida: 0, veneno: 0 })
    assert.equal(jugadoresFinales[0].largo, undefined)
})